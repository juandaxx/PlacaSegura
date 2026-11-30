<?php

namespace App\Http\Requests;

use App\Domain\Cobro\Anulacion;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Anulacion de un cobro (PATCH /api/cobros/{id}/anular). El motivo es obligatorio.
 *
 * Ejemplo: {"motivo": "Cortesía autorizada por la gerencia"}
 */
class AnularCobroRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'motivo' => ['required', 'string', 'min:'.Anulacion::LARGO_MINIMO_MOTIVO, 'max:'.Anulacion::LARGO_MAXIMO_MOTIVO],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $rango = 'entre '.Anulacion::LARGO_MINIMO_MOTIVO.' y '.Anulacion::LARGO_MAXIMO_MOTIVO.' caracteres';

        return [
            'motivo.required' => 'Indica el motivo de la anulación.',
            'motivo.string' => 'El motivo de la anulación debe ser un texto.',
            'motivo.min' => "El motivo de la anulación debe tener {$rango}.",
            'motivo.max' => "El motivo de la anulación debe tener {$rango}.",
        ];
    }

    public function motivo(): string
    {
        return $this->string('motivo')->trim()->value();
    }
}
