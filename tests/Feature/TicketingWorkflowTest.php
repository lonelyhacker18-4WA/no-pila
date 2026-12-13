<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TicketingWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_appointment_slots_one_active_ticket_and_three_creations_per_account(): void
    {
        $this->travelTo(Carbon::parse('2026-12-13 10:00:00', 'Asia/Manila'));
        $resident = User::factory()->create(['active' => true]);
        $payload = ['date' => '2026-12-14', 'session' => 'morning', 'document_type' => 'Barangay Clearance'];
        $this->actingAs($resident)->postJson('/api/appointments', $payload)->assertCreated()->assertJsonPath('ticket.number', 'A-001');
        $this->postJson('/api/appointments', $payload)->assertStatus(422);
        $this->postJson('/api/tickets/1/cancel')->assertOk();
        $this->postJson('/api/appointments', $payload)->assertCreated()->assertJsonPath('ticket.number', 'A-002');
        $this->postJson('/api/tickets/2/cancel')->assertOk();
        $this->postJson('/api/appointments', $payload)->assertCreated()->assertJsonPath('ticket.number', 'A-003');
        $this->postJson('/api/tickets/3/cancel')->assertOk();
        $this->postJson('/api/appointments', $payload)->assertStatus(422);

        $this->actingAs(User::factory()->create(['active' => true]))->postJson('/api/appointments', $payload)->assertCreated();
        $this->actingAs(User::factory()->create(['active' => true]))->postJson('/api/appointments', $payload)->assertCreated();
        $this->actingAs(User::factory()->create(['active' => true]))->postJson('/api/appointments', $payload)->assertStatus(422);
        $this->getJson('/api/appointments/availability?date=2026-12-14')->assertJsonPath('morning_remaining', 0)->assertJsonPath('afternoon_remaining', 2);
    }

    public function test_checked_in_appointments_and_priority_walkins_are_called_before_regular(): void
    {
        $this->travelTo(Carbon::parse('2026-12-13 10:00:00', 'Asia/Manila'));
        $resident = User::factory()->create(['active' => true]);
        $this->actingAs($resident)->postJson('/api/appointments', [
            'date' => '2026-12-14', 'session' => 'morning', 'document_type' => 'Cedula',
        ])->assertCreated()->assertJsonPath('ticket.number', 'A-001');

        $this->travelTo(Carbon::parse('2026-12-14 09:00:00', 'Asia/Manila'));
        $staff = User::factory()->create(['role' => 'staff', 'is_staff' => true, 'active' => true]);
        $this->actingAs($staff)->postJson('/api/staff/tickets/on-site', ['document_type' => 'Cedula'])->assertCreated()->assertJsonPath('ticket.number', 'R-001');
        $this->postJson('/api/staff/tickets/on-site', ['document_type' => 'Cedula', 'priority_kind' => 'senior'])->assertCreated()->assertJsonPath('ticket.number', 'P-001');
        $this->postJson('/api/staff/tickets/check-in', ['number' => 'A-001', 'date' => '2026-12-14'])->assertOk();
        $this->getJson('/api/tickets/board')->assertJsonPath('next.number', 'P-001');
        $this->postJson('/api/staff/tickets/call-next')->assertOk()->assertJsonPath('ticket.number', 'P-001');
        $this->postJson('/api/staff/tickets/call-next')->assertStatus(422);
        $this->postJson('/api/staff/tickets/3/action', ['action' => 'complete'])->assertOk();
        $this->postJson('/api/staff/tickets/call-next')->assertOk()->assertJsonPath('ticket.number', 'A-001');
        $this->postJson('/api/staff/tickets/1/action', ['action' => 'complete'])->assertOk();
        $this->postJson('/api/staff/tickets/call-next')->assertOk()->assertJsonPath('ticket.number', 'R-001');
    }

    public function test_admin_can_create_and_deactivate_staff_and_resident_cannot(): void
    {
        $resident = User::factory()->create(['active' => true]);
        $this->actingAs($resident)->postJson('/api/admin/staff', ['name' => 'Desk Staff', 'email' => 'desk@example.test'])->assertForbidden();
        $admin = User::factory()->create(['role' => 'admin', 'active' => true, 'is_staff' => true]);
        $staffData = ['name' => 'Desk Staff', 'email' => 'desk@example.test', 'birth_date' => '1995-03-12', 'phone_number' => '0918 222 3333'];
        $this->actingAs($admin)->postJson('/api/admin/staff', $staffData)
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->postJson('/api/admin/staff', [...$staffData, 'password' => 'staffpass123', 'password_confirmation' => 'staffpass123'])
            ->assertCreated()->assertJsonMissingPath('staff.password');
        $staff = User::where('email', 'desk@example.test')->firstOrFail();
        $this->assertSame('staff', $staff->role);
        $this->assertTrue(Hash::check('staffpass123', $staff->password));
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['email' => 'desk@example.test', 'password' => 'staffpass123'])->assertOk();
        $this->actingAs($staff)->getJson('/api/staff/tickets')->assertOk();
        $this->actingAs($admin)->patchJson("/api/admin/accounts/{$staff->id}", [
            'password' => 'newstaffpass123', 'password_confirmation' => 'newstaffpass123',
        ])->assertOk()->assertJsonMissingPath('account.password');
        $this->assertTrue(Hash::check('newstaffpass123', $staff->fresh()->password));
        $this->actingAs($admin)->patchJson("/api/admin/staff/{$staff->id}", ['active' => false])->assertOk();
        $this->actingAs($staff->fresh())->getJson('/api/staff/tickets')->assertForbidden();
        $this->actingAs($admin)->getJson('/api/admin/history')->assertOk()->assertJsonFragment(['action' => 'staff.deactivated']);
    }

    public function test_admin_can_find_and_manage_resident_accounts_by_profile_details(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'active' => true, 'is_staff' => true]);
        $birthDate = now()->subYears(25)->subMonth()->toDateString();
        $this->actingAs($admin)->postJson('/api/admin/accounts', [
            'name' => 'Lina Reyes', 'email' => 'lina@example.test',
            'birth_date' => $birthDate, 'phone_number' => '0917 444 5555',
            'password' => 'residentpass123', 'password_confirmation' => 'residentpass123',
        ])->assertCreated()->assertJsonPath('account.phone_number', '09174445555');
        $resident = User::where('email', 'lina@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('residentpass123', $resident->password));
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['email' => 'lina@example.test', 'password' => 'residentpass123'])
            ->assertOk()->assertJsonPath('user.role', 'resident');
        $this->getJson('/api/admin/accounts')->assertForbidden();
        $this->actingAs($admin);

        foreach (['Lina', '25', '09174445555', 'lina@example.test'] as $search) {
            $this->getJson('/api/admin/accounts?q='.urlencode($search))->assertOk()
                ->assertJsonPath('total', 1)
                ->assertJsonPath('accounts.0.id', $resident->id);
        }

        $this->postJson('/api/admin/staff', [
            'name' => 'Desk Clerk', 'email' => 'clerk@example.test',
            'birth_date' => now()->subYears(31)->subMonth()->toDateString(),
            'phone_number' => '0920 333 4444',
            'password' => 'clerkpass123', 'password_confirmation' => 'clerkpass123',
        ])->assertCreated();
        $staff = User::where('email', 'clerk@example.test')->firstOrFail();
        foreach (['Desk Clerk', '31', '09203334444', 'clerk@example.test'] as $search) {
            $this->getJson('/api/admin/accounts?q='.urlencode($search))->assertOk()
                ->assertJsonPath('total', 1)
                ->assertJsonPath('accounts.0.id', $staff->id);
        }
        $this->getJson('/api/admin/accounts?role=resident')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('accounts.0.id', $resident->id);
        $this->getJson('/api/admin/accounts?role=staff')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('accounts.0.id', $staff->id);

        $this->patchJson("/api/admin/accounts/{$resident->id}", [
            'name' => 'Lina D. Reyes', 'phone_number' => '0917-999-0000',
        ])->assertOk()->assertJsonPath('account.phone_number', '09179990000');
        $this->patchJson("/api/admin/accounts/{$resident->id}", [
            'password' => 'newresidentpass123', 'password_confirmation' => 'wrong',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->patchJson("/api/admin/accounts/{$resident->id}", [
            'password' => 'newresidentpass123', 'password_confirmation' => 'newresidentpass123',
        ])->assertOk()->assertJsonMissingPath('account.password');
        $this->assertFalse(Hash::check('residentpass123', $resident->fresh()->password));
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['email' => 'lina@example.test', 'password' => 'residentpass123'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'lina@example.test', 'password' => 'newresidentpass123'])->assertOk();
        $this->actingAs($admin);
        $this->patchJson("/api/admin/accounts/{$resident->id}", ['active' => false])
            ->assertOk()->assertJsonPath('account.active', false);
        $this->actingAs($resident->fresh())->getJson('/api/my-tickets')->assertForbidden();
        $this->actingAs($admin)->getJson('/api/admin/history')->assertOk()
            ->assertJsonFragment(['action' => 'account.updated']);
        $this->postJson("/api/admin/accounts/{$staff->id}/password-link")->assertNotFound();
    }
}
