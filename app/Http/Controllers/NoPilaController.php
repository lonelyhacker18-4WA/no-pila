<?php

namespace App\Http\Controllers;

use App\Models\DocumentApplication;
use App\Models\AuditEvent;
use App\Models\Ticket;
use App\Models\User;
use App\Rules\PhoneNumber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class NoPilaController extends Controller
{
    private const DOCUMENTS = ['Barangay Clearance', 'Certificate of Indigency', 'Cedula'];

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user && !$user->active) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            $user = null;
        }
        return response()->json(['user' => $user?->profileData()]);
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            'phone_number' => ['required', new PhoneNumber],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        $data['phone_number'] = User::normalizePhoneNumber($data['phone_number']);
        $user = User::create([...$data, 'role' => 'resident', 'active' => true, 'is_staff' => false]);
        AuditEvent::record($user->id, 'account.registered', 'user', $user->id);
        return response()->json(['message' => 'Account created. Please sign in.', 'email' => $user->email], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        if (!Auth::attempt([...$credentials, 'active' => true])) return response()->json(['message' => 'The email or password is incorrect, or this account is inactive.'], 422);
        $request->session()->regenerate();
        AuditEvent::record($request->user()->id, 'account.signed_in', 'user', $request->user()->id);
        return $this->me($request);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            'phone_number' => ['required', new PhoneNumber],
        ]);
        $data['phone_number'] = User::normalizePhoneNumber($data['phone_number']);
        $request->user()->update($data);
        AuditEvent::record($request->user()->id, 'account.profile_updated', 'user', $request->user()->id);
        return response()->json(['user' => $request->user()->fresh()->profileData()]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->json(['ok' => true, 'csrf' => csrf_token()]);
    }

    public function forgot(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        Password::sendResetLink($data);
        return response()->json(['message' => 'If an account exists, a reset link has been sent.']);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'], 'email' => ['required', 'email'],
            'password' => ['required', 'min:8', 'confirmed'],
        ]);
        $status = Password::reset($data, function (User $user, string $password) {
            abort_unless($user->active, 403);
            $user->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
        });
        if ($status !== Password::PasswordReset) return response()->json(['message' => __($status)], 422);
        return response()->json(['message' => 'Password updated. You can sign in now.']);
    }

    public function submit(Request $request): JsonResponse
    {
        $data = $request->validate([
            'document_type' => ['required', Rule::in(self::DOCUMENTS)],
            'full_name' => ['required', 'string', 'max:150'],
            'address' => ['required', 'string', 'max:1000'],
            'birth_date' => ['required', 'date', 'before:today'],
            'civil_status' => ['required', Rule::in(['Single', 'Married', 'Widowed', 'Separated'])],
            'purpose' => ['required', Rule::in(['Employment', 'School requirement', 'Scholarship', 'Valid ID', 'Financial assistance'])],
            'contact_number' => ['required', 'regex:/^\+?[0-9\s()-]{7,25}$/'],
            'signature' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'purok_confirmed' => ['required', 'accepted'],
        ]);
        $path = $request->file('signature')->store('signatures', 'local');
        try {
            $application = DB::transaction(function () use ($data, $path, $request) {
                $app = DocumentApplication::create([
                    ...collect($data)->except('signature')->all(),
                    'user_id' => $request->user()->id,
                    'signature_path' => $path,
                    'status' => 'awaiting_purok',
                ]);
                $app->update(['reference' => 'APP-'.str_pad((string) $app->id, 6, '0', STR_PAD_LEFT)]);
                return $app;
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($path);
            throw $e;
        }
        AuditEvent::record($request->user()->id, 'application.submitted', 'document_application', $application->id, ['reference' => $application->reference]);
        return response()->json(['reference' => $application->reference, 'status' => $application->status], 201);
    }

    public function mine(Request $request): JsonResponse
    {
        return response()->json(['applications' => DocumentApplication::where('user_id', $request->user()->id)
            ->latest()->get()->map(fn ($app) => $this->publicApplication($app))]);
    }

    public function staffIndex(Request $request): JsonResponse
    {
        $this->staffOnly($request);
        return response()->json(['applications' => DocumentApplication::latest()->limit(200)->get()->map(fn ($app) => [
            'id' => $app->id, 'reference' => $app->reference, 'document_type' => $app->document_type,
            'full_name' => $app->full_name, 'contact_number' => $app->contact_number,
            'status' => $app->status, 'queue_number' => $app->queue_number,
            'queue_date' => $app->queue_date?->toDateString(), 'service_window' => $app->service_window,
            'created_at' => $app->created_at->toIso8601String(), 'updated_at' => $app->updated_at->toIso8601String(),
        ])]);
    }

    public function staffShow(Request $request, DocumentApplication $application): JsonResponse
    {
        $this->staffOnly($request);
        return response()->json(['application' => [
            'full_name' => $application->full_name,
            'address' => $application->address,
            'birth_date' => $application->birth_date->toDateString(),
            'civil_status' => $application->civil_status,
            'purpose' => $application->purpose,
            'contact_number' => $application->contact_number,
            'signature_url' => "/api/staff/applications/{$application->id}/signature",
        ]]);
    }

    public function staffSignature(Request $request, DocumentApplication $application)
    {
        $this->staffOnly($request);
        abort_unless(Storage::disk('local')->exists($application->signature_path), 404);
        return Storage::disk('local')->response($application->signature_path);
    }

    private function publicApplication(DocumentApplication $app): array
    {
        $ticket = Ticket::where('document_application_id', $app->id)->latest()->first();
        return [
            'reference' => $app->reference, 'document_type' => $app->document_type,
            'status' => $ticket?->status ?? $app->status,
            'queue_number' => $ticket?->number ?? $app->queue_number,
            'service_window' => $ticket?->status === 'serving' ? 1 : $app->service_window,
            'created_at' => $app->created_at->toIso8601String(),
        ];
    }

    private function staffOnly(Request $request): void
    {
        abort_unless($request->user()?->active && in_array($request->user()->role, ['staff', 'admin'], true), 403);
    }
}
