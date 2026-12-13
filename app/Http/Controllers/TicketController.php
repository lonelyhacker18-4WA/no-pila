<?php

namespace App\Http\Controllers;

use App\Models\AuditEvent;
use App\Models\DocumentApplication;
use App\Models\Ticket;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TicketController extends Controller
{
    private const DOCUMENTS = ['Barangay Clearance', 'Certificate of Indigency', 'Cedula'];
    private const ACTIVE = ['booked', 'waiting', 'serving', 'skipped'];
    private const PRIORITY = ['senior', 'pwd', 'pregnant', 'assistance'];

    public function availability(Request $request): JsonResponse
    {
        $data = $request->validate(['date' => ['required', 'date_format:Y-m-d']]);
        $settings = DB::table('queue_settings')->find(1);
        $date = Carbon::createFromFormat('Y-m-d', $data['date'], 'Asia/Manila')->startOfDay();
        $allowed = $date->betweenIncluded(now()->startOfDay(), now()->addDays(30)->startOfDay())
            && in_array($date->dayOfWeekIso, json_decode($settings->working_days, true), true);
        $counts = Ticket::whereDate('ticket_date', $data['date'])->where('type', 'appointment')
            ->whereNotIn('status', ['cancelled', 'no_show'])
            ->selectRaw('session, count(*) as total')->groupBy('session')->pluck('total', 'session');
        $morningOpen = $allowed && now()->lt(Carbon::parse($data['date'].' '.$settings->morning_start, 'Asia/Manila'));
        $afternoonOpen = $allowed && now()->lt(Carbon::parse($data['date'].' '.$settings->afternoon_start, 'Asia/Manila'));
        return response()->json([
            'date' => $data['date'], 'bookable' => $allowed,
            'morning_remaining' => $morningOpen ? max(0, 2 - (int) ($counts['morning'] ?? 0)) : 0,
            'afternoon_remaining' => $afternoonOpen ? max(0, 2 - (int) ($counts['afternoon'] ?? 0)) : 0,
            'hours' => [
                'morning' => [$settings->morning_start, $settings->morning_end],
                'afternoon' => [$settings->afternoon_start, $settings->afternoon_end],
            ],
            'grace_minutes' => $settings->grace_minutes,
        ]);
    }

    public function book(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'session' => ['required', Rule::in(['morning', 'afternoon'])],
            'document_type' => ['required', Rule::in(self::DOCUMENTS)],
        ]);
        $ticket = DB::transaction(function () use ($user, $data) {
            $settings = DB::table('queue_settings')->where('id', 1)->lockForUpdate()->first();
            $date = Carbon::createFromFormat('Y-m-d', $data['date'], 'Asia/Manila')->startOfDay();
            if (!$date->betweenIncluded(now()->startOfDay(), now()->addDays(30)->startOfDay()) ||
                !in_array($date->dayOfWeekIso, json_decode($settings->working_days, true), true)) {
                abort(422, 'This date is not open for appointments.');
            }
            if (now()->gte(Carbon::parse($data['date'].' '.$settings->{$data['session'].'_start'}, 'Asia/Manila'))) {
                abort(422, 'Booking for this session has already closed.');
            }
            $this->assertCanCreate($user);
            $taken = Ticket::whereDate('ticket_date', $data['date'])->where('session', $data['session'])
                ->whereNotNull('appointment_slot')->pluck('appointment_slot')->all();
            $slot = collect([1, 2])->first(fn ($number) => !in_array($number, $taken));
            if (!$slot) abort(422, 'This appointment session is full.');
            $ticket = Ticket::create([
                'user_id' => $user->id,
                'document_application_id' => DocumentApplication::where('user_id', $user->id)
                    ->where('document_type', $data['document_type'])
                    ->whereNotIn('id', Ticket::whereIn('status', self::ACTIVE)->whereNotNull('document_application_id')->select('document_application_id'))
                    ->latest()->value('id'),
                'number' => $this->nextNumber($data['date'], 'A'),
                'ticket_date' => $data['date'],
                'session' => $data['session'],
                'appointment_slot' => $slot,
                'type' => 'appointment',
                'document_type' => $data['document_type'],
                'status' => 'booked',
            ]);
            AuditEvent::record($user->id, 'appointment.booked', 'ticket', $ticket->id, ['number' => $ticket->number, 'date' => $data['date'], 'session' => $data['session']]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)], 201);
    }

    public function mine(Request $request): JsonResponse
    {
        $this->expireOldBookings($request->user());
        return response()->json(['tickets' => Ticket::where('user_id', $request->user()->id)->latest()->get()->map(fn ($ticket) => $this->ticketData($ticket))]);
    }

    public function cancel(Request $request, Ticket $ticket): JsonResponse
    {
        abort_unless($ticket->user_id === $request->user()->id, 403);
        $this->expireOldBookings($request->user());
        $ticket->refresh();
        if (!in_array($ticket->status, ['booked', 'waiting'], true)) abort(422, 'This ticket can no longer be cancelled.');
        $ticket->update(['status' => 'cancelled', 'appointment_slot' => null, 'cancelled_at' => now()]);
        if ($ticket->document_application_id) DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'awaiting_purok']);
        AuditEvent::record($request->user()->id, 'ticket.cancelled', 'ticket', $ticket->id, ['number' => $ticket->number]);
        return response()->json(['ticket' => $this->ticketData($ticket)]);
    }

    public function board(): JsonResponse
    {
        $date = now()->toDateString();
        $waiting = Ticket::whereDate('ticket_date', $date)->where('status', 'waiting')->get();
        $priority = $waiting->filter(fn ($ticket) => $ticket->type !== 'regular')
            ->sortBy('queue_order')->values();
        $regular = $waiting->filter(fn ($ticket) => $ticket->type === 'regular')
            ->sortBy('queue_order')->values();
        $serving = Ticket::whereDate('ticket_date', $date)->where('status', 'serving')->first();
        return response()->json([
            'date' => $date,
            'serving' => $serving ? $this->publicTicket($serving) : null,
            'next' => ($priority->first() ?? $regular->first()) ? $this->publicTicket($priority->first() ?? $regular->first()) : null,
            'priority' => $priority->map(fn ($ticket) => $this->publicTicket($ticket)),
            'regular' => $regular->map(fn ($ticket) => $this->publicTicket($ticket)),
            'updated_at' => now()->toIso8601String(),
        ]);
    }

    public function staffIndex(Request $request): JsonResponse
    {
        $this->staffOnly($request);
        $this->expireOldBookings();
        $date = now()->toDateString();
        return response()->json(['tickets' => Ticket::with('user')->whereDate('ticket_date', $date)
            ->whereIn('status', ['booked', 'waiting', 'serving', 'skipped'])->orderBy('id')->get()
            ->map(fn ($ticket) => $this->ticketData($ticket, true))]);
    }

    public function issueOnSite(Request $request): JsonResponse
    {
        $this->staffOnly($request);
        $data = $request->validate([
            'document_type' => ['required', Rule::in(self::DOCUMENTS)],
            'guest_name' => ['nullable', 'string', 'max:150'],
            'account_email' => ['nullable', 'email'],
            'priority_kind' => ['nullable', Rule::in(self::PRIORITY)],
        ]);
        $ticket = DB::transaction(function () use ($data, $request) {
            $user = isset($data['account_email']) ? User::where('email', $data['account_email'])->where('active', true)->first() : null;
            if (isset($data['account_email']) && !$user) abort(422, 'Account email was not found. Leave it blank for a guest ticket.');
            if ($user) $this->assertCanCreate($user);
            $date = now()->toDateString();
            $priority = !empty($data['priority_kind']);
            $ticket = Ticket::create([
                'user_id' => $user?->id,
                'number' => $this->nextNumber($date, $priority ? 'P' : 'R'),
                'ticket_date' => $date,
                'type' => $priority ? 'priority_walkin' : 'regular',
                'priority_kind' => $data['priority_kind'] ?? null,
                'document_type' => $data['document_type'],
                'guest_name' => $data['guest_name'] ?? null,
                'status' => 'waiting',
                'checked_in_at' => now(),
                'queue_order' => $this->nextQueueOrder($date),
            ]);
            AuditEvent::record($request->user()->id, 'ticket.issued_on_site', 'ticket', $ticket->id, ['number' => $ticket->number, 'priority' => $priority]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)], 201);
    }

    public function issueFromApplication(Request $request, DocumentApplication $application): JsonResponse
    {
        $this->staffOnly($request);
        $data = $request->validate(['priority_kind' => ['nullable', Rule::in(self::PRIORITY)]]);
        $ticket = DB::transaction(function () use ($application, $request, $data) {
            $application->refresh();
            if ($application->status !== 'awaiting_purok') abort(422, 'This application has already been checked.');
            if ($application->user_id) $this->assertCanCreate(User::findOrFail($application->user_id));
            $date = now()->toDateString();
            $priority = !empty($data['priority_kind']);
            $ticket = Ticket::create([
                'user_id' => $application->user_id,
                'document_application_id' => $application->id,
                'number' => $this->nextNumber($date, $priority ? 'P' : 'R'),
                'ticket_date' => $date,
                'type' => $priority ? 'priority_walkin' : 'regular',
                'priority_kind' => $data['priority_kind'] ?? null,
                'document_type' => $application->document_type,
                'guest_name' => $application->full_name,
                'status' => 'waiting',
                'checked_in_at' => now(),
                'queue_order' => $this->nextQueueOrder($date),
            ]);
            $application->update(['status' => 'queued', 'queue_date' => $date]);
            AuditEvent::record($request->user()->id, 'application.checked_and_ticketed', 'document_application', $application->id, ['reference' => $application->reference, 'ticket' => $ticket->number]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)], 201);
    }

    public function checkIn(Request $request): JsonResponse
    {
        $this->staffOnly($request);
        $data = $request->validate(['number' => ['required', 'string'], 'date' => ['required', 'date_format:Y-m-d']]);
        $ticket = DB::transaction(function () use ($data, $request) {
            $ticket = Ticket::where('number', strtoupper(trim($data['number'])))
                ->whereDate('ticket_date', $data['date'])->lockForUpdate()->first();
            if (!$ticket || $ticket->type !== 'appointment' || $ticket->status !== 'booked') abort(422, 'No bookable appointment matches that number and date.');
            if ($ticket->ticket_date->toDateString() !== now()->toDateString()) abort(422, 'Check-in is only available on the appointment date.');
            $settings = DB::table('queue_settings')->find(1);
            $start = Carbon::parse($data['date'].' '.$settings->{$ticket->session.'_start'}, 'Asia/Manila');
            $end = Carbon::parse($data['date'].' '.$settings->{$ticket->session.'_end'}, 'Asia/Manila')->addMinutes($settings->grace_minutes);
            if (now()->lt($start) || now()->gt($end)) abort(422, 'This appointment is outside its check-in hours.');
            $ticket->update(['status' => 'waiting', 'checked_in_at' => now(), 'queue_order' => $this->nextQueueOrder($data['date'])]);
            if ($ticket->document_application_id) {
                DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'queued', 'queue_date' => $data['date']]);
            }
            AuditEvent::record($request->user()->id, 'appointment.checked_in', 'ticket', $ticket->id, ['number' => $ticket->number]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)]);
    }

    public function promote(Request $request, Ticket $ticket): JsonResponse
    {
        $this->staffOnly($request);
        $data = $request->validate(['priority_kind' => ['required', Rule::in(self::PRIORITY)]]);
        $ticket = DB::transaction(function () use ($ticket, $data, $request) {
            $ticket->refresh();
            if ($ticket->status !== 'waiting' || $ticket->type !== 'regular' || $ticket->ticket_date->toDateString() !== now()->toDateString()) abort(422, 'Only a regular waiting ticket for today can be changed to priority.');
            $old = $ticket->number;
            $ticket->update([
                'original_number' => $old,
                'number' => $this->nextNumber(now()->toDateString(), 'P'),
                'type' => 'priority_walkin',
                'priority_kind' => $data['priority_kind'],
            ]);
            AuditEvent::record($request->user()->id, 'ticket.priority_changed', 'ticket', $ticket->id, ['from' => $old, 'to' => $ticket->number, 'category' => $data['priority_kind']]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)]);
    }

    public function callNext(Request $request): JsonResponse
    {
        $this->staffOnly($request);
        $ticket = DB::transaction(function () use ($request) {
            $date = now()->toDateString();
            if (Ticket::whereDate('ticket_date', $date)->where('status', 'serving')->exists()) abort(422, 'Complete or skip the current ticket first.');
            $ticket = Ticket::whereDate('ticket_date', $date)->where('status', 'waiting')
                ->orderByRaw("case when type = 'regular' then 1 else 0 end")
                ->orderBy('queue_order')->orderBy('id')->lockForUpdate()->first();
            if (!$ticket) abort(422, 'There are no checked-in tickets waiting.');
            $ticket->update(['status' => 'serving', 'called_at' => now()]);
            if ($ticket->document_application_id) DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'serving']);
            AuditEvent::record($request->user()->id, 'ticket.called', 'ticket', $ticket->id, ['number' => $ticket->number]);
            return $ticket;
        });
        return response()->json(['ticket' => $this->ticketData($ticket)]);
    }

    public function action(Request $request, Ticket $ticket): JsonResponse
    {
        $this->staffOnly($request);
        $data = $request->validate(['action' => ['required', Rule::in(['recall', 'complete', 'skip', 'return'])]]);
        $ticket->refresh();
        if ($data['action'] === 'recall' && $ticket->status === 'serving') $ticket->update(['called_at' => now()]);
        elseif ($data['action'] === 'complete' && $ticket->status === 'serving') {
            $ticket->update(['status' => 'completed', 'completed_at' => now()]);
            if ($ticket->document_application_id) DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'completed']);
        }
        elseif ($data['action'] === 'skip' && $ticket->status === 'serving') {
            $ticket->update(['status' => 'skipped']);
            if ($ticket->document_application_id) DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'skipped']);
        }
        elseif ($data['action'] === 'return' && $ticket->status === 'skipped') {
            $ticket->update(['status' => 'waiting', 'checked_in_at' => now(), 'queue_order' => $this->nextQueueOrder($ticket->ticket_date->toDateString())]);
            if ($ticket->document_application_id) DocumentApplication::whereKey($ticket->document_application_id)->update(['status' => 'queued']);
        }
        else abort(422, 'This action is not available for this ticket.');
        AuditEvent::record($request->user()->id, 'ticket.'.$data['action'], 'ticket', $ticket->id, ['number' => $ticket->number]);
        return response()->json(['ticket' => $this->ticketData($ticket)]);
    }

    private function assertCanCreate(User $user): void
    {
        $this->expireOldBookings($user);
        if (Ticket::where('user_id', $user->id)->whereIn('status', self::ACTIVE)->exists()) abort(422, 'Your account already has an active ticket.');
        if (Ticket::where('user_id', $user->id)->whereDate('created_at', now()->toDateString())->count() >= 3) abort(422, 'Your account has reached the three-ticket daily limit.');
    }

    private function expireOldBookings(?User $user = null): void
    {
        $settings = DB::table('queue_settings')->find(1);
        $query = Ticket::where('type', 'appointment')->where('status', 'booked');
        if ($user) $query->where('user_id', $user->id);
        foreach ($query->get() as $ticket) {
            $end = Carbon::parse($ticket->ticket_date->toDateString().' '.$settings->{$ticket->session.'_end'}, 'Asia/Manila')
                ->addMinutes($settings->grace_minutes);
            if (now()->gt($end)) {
                $ticket->update(['status' => 'no_show', 'appointment_slot' => null]);
                AuditEvent::record(null, 'appointment.no_show', 'ticket', $ticket->id, ['number' => $ticket->number]);
            }
        }
    }

    private function nextNumber(string $date, string $prefix): string
    {
        $last = Ticket::whereDate('ticket_date', $date)
            ->where(fn ($query) => $query->where('number', 'like', $prefix.'-%')->orWhere('original_number', 'like', $prefix.'-%'))
            ->get(['number', 'original_number'])->flatMap(fn ($ticket) => [$ticket->number, $ticket->original_number])
            ->filter(fn ($number) => str_starts_with((string) $number, $prefix.'-'))
            ->map(fn ($number) => (int) substr($number, 2))->max() ?? 0;
        return $prefix.'-'.str_pad((string) ($last + 1), 3, '0', STR_PAD_LEFT);
    }

    private function nextQueueOrder(string $date): int
    {
        return ((int) Ticket::whereDate('ticket_date', $date)->max('queue_order')) + 1;
    }

    private function publicTicket(Ticket $ticket): array
    {
        return ['number' => $ticket->number, 'type' => $ticket->type, 'document_type' => $ticket->document_type];
    }

    private function ticketData(Ticket $ticket, bool $staff = false): array
    {
        $data = [
            'id' => $ticket->id, 'number' => $ticket->number,
            'date' => $ticket->ticket_date->toDateString(), 'session' => $ticket->session,
            'type' => $ticket->type, 'document_type' => $ticket->document_type,
            'status' => $ticket->status, 'created_at' => $ticket->created_at->toIso8601String(),
        ];
        if ($staff) $data += [
            'name' => $ticket->user?->name ?? $ticket->guest_name,
            'email' => $ticket->user?->email,
            'queue_order' => $ticket->queue_order,
            'priority_kind' => $ticket->priority_kind,
            'original_number' => $ticket->original_number,
        ];
        return $data;
    }

    private function staffOnly(Request $request): void
    {
        abort_unless($request->user()?->active && in_array($request->user()->role, ['staff', 'admin'], true), 403);
    }
}
