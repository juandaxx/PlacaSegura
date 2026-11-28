<?php

namespace App\Http\Requests\Concerns;

/**
 * Normaliza el campo "email" antes de validar: sin espacios y en minusculas,
 * para que Ana@Correo.com y ana@correo.com no queden como usuarios distintos.
 */
trait NormalizaEmail
{
    protected function prepareForValidation(): void
    {
        if ($this->filled('email')) {
            $this->merge(['email' => mb_strtolower(trim((string) $this->input('email')))]);
        }
    }
}
