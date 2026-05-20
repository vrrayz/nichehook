<?php

use App\Http\Controllers\ProfileController;
use App\Http\Controllers\LeadSearchController;
use App\Http\Controllers\WebhookController;
use App\Http\Controllers\LeadController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return redirect()->route('dashboard');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', [LeadSearchController::class, 'index'])->name('dashboard');
    Route::post('/searches', [LeadSearchController::class, 'store'])->name('searches.store');
    Route::get('/searches/{id}', [LeadSearchController::class, 'show'])->name('searches.show');
    Route::delete('/searches/{id}', [LeadSearchController::class, 'destroy'])->name('searches.destroy');

    Route::post('/webhooks', [WebhookController::class, 'store'])->name('webhooks.store');
    Route::delete('/webhooks/{id}', [WebhookController::class, 'destroy'])->name('webhooks.destroy');
    Route::post('/webhooks/{id}/test', [WebhookController::class, 'test'])->name('webhooks.test');

    Route::post('/leads/{id}/push', [LeadController::class, 'pushToWebhook'])->name('leads.push');
});

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
