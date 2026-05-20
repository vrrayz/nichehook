<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('leads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lead_search_id')->constrained('lead_searches')->onDelete('cascade');
            $table->string('business_name');
            $table->string('address')->nullable();
            $table->string('phone')->nullable();
            $table->string('website')->nullable();
            $table->json('emails')->nullable(); // JSON array of email addresses
            $table->json('socials')->nullable(); // JSON array/object of social profile links
            $table->string('email_verification_status')->default('unverified'); // unverified, valid, invalid
            $table->string('webhook_status')->default('pending'); // pending, sent, failed
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('leads');
    }
};
