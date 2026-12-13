<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DocumentApplication extends Model
{
    protected $fillable = [
        'user_id', 'reference', 'document_type', 'full_name', 'address',
        'birth_date', 'civil_status', 'purpose', 'contact_number',
        'signature_path', 'purok_confirmed', 'status', 'queue_date',
        'queue_sequence', 'called_at', 'service_window',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'queue_date' => 'date',
            'called_at' => 'datetime',
            'purok_confirmed' => 'boolean',
        ];
    }

    public function getQueueNumberAttribute(): ?string
    {
        if (!$this->queue_sequence) return null;
        $prefix = match ($this->document_type) {
            'Barangay Clearance' => 'A',
            'Certificate of Indigency' => 'B',
            'Cedula' => 'C',
            default => 'X',
        };
        return $prefix.'-'.str_pad((string) $this->queue_sequence, 3, '0', STR_PAD_LEFT);
    }
}
