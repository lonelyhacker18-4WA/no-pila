<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('resident');
            $table->boolean('active')->default(true);
        });
        DB::table('users')->where('is_staff', true)->update(['role' => 'staff']);

        Schema::create('queue_settings', function (Blueprint $table) {
            $table->id();
            $table->time('morning_start')->default('08:00');
            $table->time('morning_end')->default('12:00');
            $table->time('afternoon_start')->default('13:00');
            $table->time('afternoon_end')->default('17:00');
            $table->unsignedSmallInteger('grace_minutes')->default(15);
            $table->string('working_days')->default('[1,2,3,4,5]');
            $table->timestamps();
        });
        DB::table('queue_settings')->insert([
            'id' => 1, 'morning_start' => '08:00', 'morning_end' => '12:00',
            'afternoon_start' => '13:00', 'afternoon_end' => '17:00',
            'grace_minutes' => 15, 'working_days' => '[1,2,3,4,5]',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('document_application_id')->nullable()->constrained()->nullOnDelete();
            $table->string('number');
            $table->string('original_number')->nullable();
            $table->date('ticket_date');
            $table->string('session')->nullable();
            $table->unsignedTinyInteger('appointment_slot')->nullable();
            $table->string('type');
            $table->string('priority_kind')->nullable();
            $table->string('document_type');
            $table->string('guest_name')->nullable();
            $table->string('status');
            $table->timestamp('checked_in_at')->nullable();
            $table->timestamp('called_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
            $table->unique(['ticket_date', 'number']);
            $table->unique(['ticket_date', 'session', 'appointment_slot'], 'appointment_slot_unique');
            $table->index(['ticket_date', 'status', 'type']);
            $table->index(['user_id', 'status']);
        });

        Schema::create('audit_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action');
            $table->string('subject_type');
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('details')->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_events');
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('queue_settings');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'active']);
        });
    }
};
