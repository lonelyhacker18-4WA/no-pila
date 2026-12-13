<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('document_applications', function (Blueprint $table) {
            $table->unsignedTinyInteger('service_window')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('document_applications', function (Blueprint $table) {
            $table->dropColumn('service_window');
        });
    }
};
