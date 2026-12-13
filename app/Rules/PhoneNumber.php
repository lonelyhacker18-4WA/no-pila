<?php

namespace App\Rules;

use App\Models\User;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class PhoneNumber implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || !preg_match('/^\+?[0-9\s()-]+$/', $value)
            || !preg_match('/^\+?[0-9]{7,15}$/', User::normalizePhoneNumber($value))) {
            $fail('The :attribute must contain 7 to 15 digits.');
        }
    }
}
