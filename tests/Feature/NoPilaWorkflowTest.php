<?php

namespace Tests\Feature;

use App\Models\DocumentApplication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class NoPilaWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_signed_in_application_appears_in_account_and_can_be_called_by_staff(): void
    {
        Storage::fake('local');
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl5QpEAAAAASUVORK5CYII=');
        $fields = [
            'document_type' => 'Barangay Clearance',
            'full_name' => 'Juan Dela Cruz',
            'address' => 'Purok 1, Poblacion, Valencia City',
            'birth_date' => '1990-01-01',
            'civil_status' => 'Single',
            'purpose' => 'Employment',
            'contact_number' => '09171234567',
            'signature' => UploadedFile::fake()->createWithContent('signature.png', $png),
        ];
        $this->postJson('/api/applications', $fields)->assertUnauthorized();
        $resident = User::factory()->create();
        $this->actingAs($resident)->postJson('/api/applications', $fields)->assertStatus(422)->assertJsonValidationErrors('purok_confirmed');

        $fields['signature'] = UploadedFile::fake()->createWithContent('signature.png', $png);
        $response = $this->postJson('/api/applications', [...$fields, 'purok_confirmed' => '1'])
            ->assertCreated()->assertJsonPath('reference', 'APP-000001');
        $app = DocumentApplication::firstOrFail();
        Storage::disk('local')->assertExists($app->signature_path);
        $this->assertSame($resident->id, $app->user_id);
        $this->getJson('/api/my-applications')->assertOk()
            ->assertJsonPath('applications.0.reference', $response['reference'])
            ->assertJsonPath('applications.0.status', 'awaiting_purok');

        $this->actingAs($resident)->postJson("/api/staff/applications/{$app->id}/issue-ticket", [])->assertForbidden();
        $this->postJson('/api/staff/tickets/call-next')->assertForbidden();
        $this->getJson("/api/staff/applications/{$app->id}")->assertForbidden();
        $this->get("/api/staff/applications/{$app->id}/signature")->assertForbidden();
        $staff = User::factory()->create(['is_staff' => true, 'role' => 'staff', 'active' => true]);
        $this->actingAs($staff)->getJson("/api/staff/applications/{$app->id}")->assertOk()->assertJsonPath('application.full_name', 'Juan Dela Cruz');
        $this->get("/api/staff/applications/{$app->id}/signature")->assertOk();
        $this->actingAs($staff)->postJson("/api/staff/applications/{$app->id}/issue-ticket", [])->assertCreated()->assertJsonPath('ticket.number', 'R-001');
        $this->getJson('/api/tickets/board')->assertOk()->assertJsonPath('next.number', 'R-001');
        $this->postJson('/api/staff/tickets/call-next')->assertOk()->assertJsonPath('ticket.number', 'R-001');
        $this->getJson('/api/tickets/board')->assertJsonPath('serving.number', 'R-001');
        $this->postJson('/api/staff/tickets/1/action', ['action' => 'complete'])->assertOk();
        $this->getJson('/api/tickets/board')->assertJsonPath('serving', null);
    }

    public function test_registration_login_and_private_application_history(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Incomplete Account', 'email' => 'incomplete@example.test',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['birth_date', 'phone_number']);
        $this->postJson('/api/register', [
            'name' => 'Maria Santos', 'email' => 'maria@example.test',
            'birth_date' => '1990-06-15', 'phone_number' => '0917 123 4567',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ])->assertCreated()->assertJsonPath('email', 'maria@example.test');
        $this->getJson('/api/me')->assertJsonPath('user', null);
        $this->getJson('/api/my-applications')->assertUnauthorized();
        $this->postJson('/api/login', ['email' => 'maria@example.test', 'password' => 'wrong'])->assertStatus(422);
        $this->postJson('/api/login', ['email' => 'maria@example.test', 'password' => 'password123'])->assertOk()
            ->assertJsonPath('user.birth_date', '1990-06-15')
            ->assertJsonPath('user.phone_number', '09171234567');
        $this->getJson('/api/me')->assertJsonPath('user.email', 'maria@example.test')
            ->assertJsonPath('user.phone_number', '09171234567');
        $this->patchJson('/api/profile', [
            'name' => 'Maria D. Santos', 'birth_date' => '1990-06-15', 'phone_number' => '0917-777-8888',
        ])->assertOk()->assertJsonPath('user.name', 'Maria D. Santos')
            ->assertJsonPath('user.phone_number', '09177778888');
        $this->getJson('/api/my-applications')->assertOk()->assertJsonPath('applications', []);
        $this->postJson('/api/logout')->assertOk();
        $this->getJson('/api/my-applications')->assertUnauthorized();
    }

    public function test_password_reset_link_and_token_work(): void
    {
        $user = User::factory()->create(['email' => 'resident@example.test']);
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        $token = Password::createToken($user);
        $this->get('/reset-password/'.$token.'?email=resident%40example.test')->assertOk();
        $this->postJson('/api/reset-password', [
            'token' => $token, 'email' => $user->email,
            'password' => 'newpassword123', 'password_confirmation' => 'newpassword123',
        ])->assertOk();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'newpassword123'])->assertOk();
    }

}
