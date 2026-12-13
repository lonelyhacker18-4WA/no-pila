<?php

namespace App\Http\Controllers;

use App\Models\AuditEvent;
use App\Models\DocumentApplication;
use App\Models\Ticket;
use App\Models\User;
use App\Rules\PhoneNumber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $today = now()->toDateString();
        return response()->json([
            'stats' => [
                'residents_active' => User::where('role', 'resident')->where('active', true)->count(),
                'staff_active' => User::where('role', 'staff')->where('active', true)->count(),
                'appointments_today' => Ticket::where('type', 'appointment')->whereDate('ticket_date', $today)->whereNotIn('status', ['cancelled', 'no_show'])->count(),
                'priority_waiting' => Ticket::whereDate('ticket_date', $today)->where('status', 'waiting')->where('type', '!=', 'regular')->count(),
                'regular_waiting' => Ticket::whereDate('ticket_date', $today)->where('status', 'waiting')->where('type', 'regular')->count(),
                'completed_today' => Ticket::whereDate('ticket_date', $today)->where('status', 'completed')->count(),
            ],
            'settings' => $this->settingsData(),
        ]);
    }

    public function createStaff(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            'phone_number' => ['required', new PhoneNumber],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        $data['phone_number'] = User::normalizePhoneNumber($data['phone_number']);
        $staff = User::create([
            ...$data, 'role' => 'staff',
            'is_staff' => true, 'active' => true,
        ]);
        AuditEvent::record($request->user()->id, 'staff.created', 'user', $staff->id, ['email' => $staff->email]);
        return response()->json([
            'staff' => $staff->profileData(),
            'message' => 'Staff account created. The staff member can now sign in with the password you set.',
        ], 201);
    }

    public function updateStaff(Request $request, User $user): JsonResponse
    {
        $this->adminOnly($request);
        abort_unless($user->role === 'staff', 404);
        $data = $request->validate(['active' => ['required', 'boolean']]);
        $user->update(['active' => $data['active']]);
        AuditEvent::record($request->user()->id, $data['active'] ? 'staff.activated' : 'staff.deactivated', 'user', $user->id, ['email' => $user->email]);
        return response()->json(['staff' => $user->only('id', 'name', 'email', 'active')]);
    }

    public function accounts(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:150'],
            'page' => ['nullable', 'integer', 'min:1'],
            'role' => ['nullable', Rule::in(['resident', 'staff'])],
        ]);
        $query = User::whereIn('role', ['resident', 'staff']);
        if (!empty($data['role'])) $query->where('role', $data['role']);
        $search = trim($data['q'] ?? '');
        if ($search !== '') {
            $phone = User::normalizePhoneNumber($search);
            $query->where(function ($query) use ($search, $phone) {
                $query->where('name', 'like', '%'.$search.'%')
                    ->orWhere('email', 'like', '%'.$search.'%')
                    ->orWhere('phone_number', 'like', '%'.$phone.'%');
                if (ctype_digit($search) && (int) $search <= 130) {
                    $age = (int) $search;
                    $query->orWhereBetween('birth_date', [
                        now()->subYears($age + 1)->addDay()->toDateString(),
                        now()->subYears($age)->toDateString(),
                    ]);
                }
            });
        }
        $accounts = $query->orderBy('name')->paginate(20);
        return response()->json([
            'accounts' => $accounts->getCollection()->map(fn ($user) => $user->profileData()),
            'page' => $accounts->currentPage(),
            'last_page' => $accounts->lastPage(),
            'total' => $accounts->total(),
        ]);
    }

    public function createResident(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            'phone_number' => ['required', new PhoneNumber],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        $data['phone_number'] = User::normalizePhoneNumber($data['phone_number']);
        $resident = User::create([...$data, 'role' => 'resident', 'is_staff' => false, 'active' => true]);
        AuditEvent::record($request->user()->id, 'resident.created', 'user', $resident->id, ['email' => $resident->email]);
        return response()->json([
            'account' => $resident->profileData(),
            'message' => 'Resident account created. The resident can now sign in with the password you set.',
        ], 201);
    }

    public function updateAccount(Request $request, User $user): JsonResponse
    {
        $this->adminOnly($request);
        abort_unless(in_array($user->role, ['resident', 'staff'], true), 404);
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'birth_date' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'phone_number' => ['sometimes', 'nullable', new PhoneNumber],
            'active' => ['sometimes', 'required', 'boolean'],
            'password' => ['sometimes', 'required', 'string', 'min:8', 'confirmed'],
        ]);
        if (!$data) abort(422, 'No account changes were provided.');
        if (isset($data['phone_number'])) $data['phone_number'] = User::normalizePhoneNumber($data['phone_number']);
        $oldEmail = $user->email;
        $passwordChanged = array_key_exists('password', $data);
        $user->update($data);
        if ($user->email !== $oldEmail) DB::table('password_reset_tokens')->where('email', $oldEmail)->delete();
        if ($passwordChanged) {
            $user->forceFill(['remember_token' => Str::random(60)])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
        }
        AuditEvent::record($request->user()->id, 'account.updated', 'user', $user->id, ['fields' => array_keys($data)]);
        return response()->json(['account' => $user->fresh()->profileData()]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $data = $request->validate([
            'morning_start' => ['required', 'date_format:H:i'],
            'morning_end' => ['required', 'date_format:H:i'],
            'afternoon_start' => ['required', 'date_format:H:i'],
            'afternoon_end' => ['required', 'date_format:H:i'],
            'grace_minutes' => ['required', 'integer', 'between:0,60'],
            'working_days' => ['required', 'array', 'min:1'],
            'working_days.*' => ['required', 'integer', 'between:1,7', 'distinct'],
        ]);
        if (!($data['morning_start'] < $data['morning_end'] &&
            $data['morning_end'] <= $data['afternoon_start'] &&
            $data['afternoon_start'] < $data['afternoon_end'])) {
            abort(422, 'Appointment hours must be in order and must not overlap.');
        }
        DB::table('queue_settings')->where('id', 1)->update([
            'morning_start' => $data['morning_start'], 'morning_end' => $data['morning_end'],
            'afternoon_start' => $data['afternoon_start'], 'afternoon_end' => $data['afternoon_end'],
            'grace_minutes' => $data['grace_minutes'],
            'working_days' => json_encode(array_values($data['working_days'])),
            'updated_at' => now(),
        ]);
        AuditEvent::record($request->user()->id, 'settings.updated', 'queue_settings', 1, $data);
        return response()->json(['settings' => $this->settingsData()]);
    }

    public function history(Request $request): JsonResponse
    {
        $this->adminOnly($request);
        $page = max(1, $request->integer('page', 1));
        $events = AuditEvent::with('actor')->latest()->paginate(50, ['*'], 'page', $page);
        $tickets = Ticket::with('user')->latest()->paginate(50, ['*'], 'page', $page);
        $applications = DocumentApplication::latest()->paginate(50, ['*'], 'page', $page);
        return response()->json([
            'page' => $page,
            'has_more' => $events->hasMorePages() || $tickets->hasMorePages() || $applications->hasMorePages(),
            'events' => $events->getCollection()->map(fn ($event) => [
                'id' => $event->id, 'when' => $event->created_at->toIso8601String(),
                'actor' => $event->actor?->email ?? 'System', 'action' => $event->action,
                'subject_type' => $event->subject_type, 'subject_id' => $event->subject_id,
                'details' => $event->details,
            ]),
            'tickets' => $tickets->getCollection()->map(fn ($ticket) => [
                'number' => $ticket->number, 'date' => $ticket->ticket_date->toDateString(),
                'type' => $ticket->type, 'status' => $ticket->status,
                'resident' => $ticket->user?->name ?? $ticket->guest_name,
                'document_type' => $ticket->document_type,
            ]),
            'applications' => $applications->getCollection()->map(fn ($app) => [
                'reference' => $app->reference, 'resident' => $app->full_name,
                'document_type' => $app->document_type, 'status' => $app->status,
                'created_at' => $app->created_at->toIso8601String(),
            ]),
        ]);
    }

    private function settingsData(): array
    {
        $settings = DB::table('queue_settings')->find(1);
        return [
            'morning_start' => substr($settings->morning_start, 0, 5),
            'morning_end' => substr($settings->morning_end, 0, 5),
            'afternoon_start' => substr($settings->afternoon_start, 0, 5),
            'afternoon_end' => substr($settings->afternoon_end, 0, 5),
            'grace_minutes' => $settings->grace_minutes,
            'working_days' => json_decode($settings->working_days, true),
        ];
    }

    private function adminOnly(Request $request): void
    {
        abort_unless($request->user()?->active && $request->user()->role === 'admin', 403);
    }
}
