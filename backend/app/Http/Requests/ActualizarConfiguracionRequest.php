<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Valores de operacion que ajusta el administrador (PUT /api/configuracion).
 *
 * Ejemplo: {"umbral_confianza": 0.85, "umbral_alerta_capacidad": 90}
 */
class ActualizarConfiguracionRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'umbral_confianza' => ['required', 'numeric', 'between:0.5,1'],
            'umbral_alerta_capacidad' => ['required', 'integer', 'between:50,100'],
            // Cambiarla movería el limite de los dias operativos con cobros ya generados.
            'hora_inicio_dia_operativo' => ['prohibited'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'umbral_confianza.required' => 'Indica la confianza mínima de lectura.',
            'umbral_confianza.numeric' => 'La confianza mínima debe estar entre 0.5 y 1 (50 % a 100 %).',
            'umbral_confianza.between' => 'La confianza mínima debe estar entre 0.5 y 1 (50 % a 100 %).',
            'umbral_alerta_capacidad.required' => 'Indica el porcentaje de alerta de capacidad.',
            'umbral_alerta_capacidad.integer' => 'La alerta de capacidad debe ser un porcentaje entero entre 50 y 100.',
            'umbral_alerta_capacidad.between' => 'La alerta de capacidad debe estar entre 50 % y 100 %.',
            'hora_inicio_dia_operativo.prohibited' => 'La hora de inicio del día operativo es fija y no se cambia desde la configuración.',
        ];
    }

    public function umbralConfianza(): float
    {
        return (float) $this->validated('umbral_confianza');
    }

    public function umbralAlertaCapacidad(): int
    {
        return (int) $this->validated('umbral_alerta_capacidad');
    }
}
