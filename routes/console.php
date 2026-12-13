<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use App\Models\User;
use App\Models\AuditEvent;
use function Laravel\Prompts\password;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('no-pila:make-staff {email}', function (string $email) {
    $user = User::where('email', $email)->first();
    if (!$user) {
        $this->error('Register this email in the app first.');
        return 1;
    }
    if ($user->role === 'admin') {
        $this->error('Admin accounts cannot be changed to staff.');
        return 1;
    }
    $user->update(['is_staff' => true, 'role' => 'staff', 'active' => true]);
    $this->info("Staff access enabled for {$email}.");
})->purpose('Grant staff queue access to a registered user');

Artisan::command('no-pila:create-admin {email} {--name=Administrator}', function (string $email) {
    $secret = password('Admin password');
    if (strlen($secret) < 8) {
        $this->error('Password must be at least 8 characters.');
        return 1;
    }
    $user = User::firstOrNew(['email' => $email]);
    $user->fill([
        'name' => $this->option('name'), 'password' => $secret,
        'role' => 'admin', 'active' => true, 'is_staff' => true,
    ]);
    $user->save();
    AuditEvent::record($user->id, 'admin.provisioned', 'user', $user->id);
    $this->info("Admin access is ready for {$email}.");
})->purpose('Create or update the first administrator with a hidden password prompt');
