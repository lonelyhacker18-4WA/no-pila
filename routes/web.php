<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\NoPilaController;
use App\Http\Controllers\TicketController;
use App\Http\Controllers\AdminController;
use App\Http\Middleware\EnsureActiveUser;

Route::prefix('api')->group(function () {
    Route::get('/me', [NoPilaController::class, 'me']);
    Route::get('/tickets/board', [TicketController::class, 'board']);
    Route::get('/appointments/availability', [TicketController::class, 'availability']);
    Route::post('/register', [NoPilaController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [NoPilaController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/forgot-password', [NoPilaController::class, 'forgot'])->middleware('throttle:5,1');
    Route::post('/reset-password', [NoPilaController::class, 'reset'])->middleware('throttle:5,1');
    Route::post('/logout', [NoPilaController::class, 'logout'])->middleware('auth');
    Route::middleware(['auth', EnsureActiveUser::class])->group(function () {
        Route::post('/applications', [NoPilaController::class, 'submit'])->middleware('throttle:10,1');
        Route::patch('/profile', [NoPilaController::class, 'updateProfile']);
        Route::get('/my-applications', [NoPilaController::class, 'mine']);
        Route::get('/my-tickets', [TicketController::class, 'mine']);
        Route::post('/appointments', [TicketController::class, 'book'])->middleware('throttle:10,1');
        Route::post('/tickets/{ticket}/cancel', [TicketController::class, 'cancel']);
        Route::get('/staff/tickets', [TicketController::class, 'staffIndex']);
        Route::post('/staff/tickets/on-site', [TicketController::class, 'issueOnSite']);
        Route::post('/staff/applications/{application}/issue-ticket', [TicketController::class, 'issueFromApplication']);
        Route::post('/staff/tickets/check-in', [TicketController::class, 'checkIn']);
        Route::post('/staff/tickets/call-next', [TicketController::class, 'callNext']);
        Route::post('/staff/tickets/{ticket}/promote', [TicketController::class, 'promote']);
        Route::post('/staff/tickets/{ticket}/action', [TicketController::class, 'action']);
        Route::get('/admin/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/admin/accounts', [AdminController::class, 'accounts']);
        Route::post('/admin/accounts', [AdminController::class, 'createResident']);
        Route::patch('/admin/accounts/{user}', [AdminController::class, 'updateAccount']);
        Route::get('/admin/history', [AdminController::class, 'history']);
        Route::post('/admin/staff', [AdminController::class, 'createStaff']);
        Route::patch('/admin/staff/{user}', [AdminController::class, 'updateStaff']);
        Route::patch('/admin/settings', [AdminController::class, 'updateSettings']);
        Route::get('/staff/applications', [NoPilaController::class, 'staffIndex']);
        Route::get('/staff/applications/{application}', [NoPilaController::class, 'staffShow']);
        Route::get('/staff/applications/{application}/signature', [NoPilaController::class, 'staffSignature']);
    });
});

Route::view('/reset-password/{token}', 'app')->name('password.reset');
Route::view('/queue/priority', 'app');
Route::view('/{path?}', 'app')->where('path', '^(?!api|up).*$');
