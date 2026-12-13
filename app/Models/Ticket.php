<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Ticket extends Model
{
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
    protected $fillable = [
        'user_id', 'document_application_id', 'number', 'original_number',
        'ticket_date', 'session', 'appointment_slot', 'type', 'priority_kind',
        'document_type', 'guest_name', 'status', 'checked_in_at', 'called_at',
        'completed_at', 'cancelled_at',
        'queue_order',
    ];

    protected function casts(): array
    {
        return [
            'ticket_date' => 'date',
            'checked_in_at' => 'datetime',
            'called_at' => 'datetime',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }
}
