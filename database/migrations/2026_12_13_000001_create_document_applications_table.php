<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_staff')->default(false);
        });

        Schema::create('document_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reference')->nullable()->unique();
            $table->string('document_type');
            $table->string('full_name');
            $table->text('address');
            $table->date('birth_date');
            $table->string('civil_status');
            $table->string('purpose');
            $table->string('contact_number', 30);
            $table->string('signature_path');
            $table->boolean('purok_confirmed');
            $table->string('status')->default('awaiting_purok');
            $table->date('queue_date')->nullable();
            $table->unsignedInteger('queue_sequence')->nullable();
            $table->timestamp('called_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'created_at']);
            $table->unique(['document_type', 'queue_date', 'queue_sequence'], 'daily_service_number');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_applications');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('is_staff'));
    }
};
