<?php

namespace App\Http\Requests;

use App\Domain\Tarifa\NombreFranja;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Datos para crear una tarifa (POST /api/tarifas).
 *
 * El tipo de vehiculo y la franja se envian por nombre ("carro", "nocturna").
 * sede_id es opcional mientras exista una sola sede.
 */
class CrearTarifaRequest extends FormRequest
{
    /**
     * Reglas del valor de una tarifa; las reutiliza ActualizarTarifaRequest.
     */
    public const REGLAS_VALOR = ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'];

    /**
     * Mensajes del valor; tambien los usa ActualizarTarifaRequest.
     */
    public const MENSAJES_VALOR = [
        'valor.required' => 'Indica el valor de la tarifa.',
        'valor.numeric' => 'El valor debe ser un número.',
        'valor.decimal' => 'El valor admite hasta dos decimales.',
        'valor.min' => 'El valor no puede ser negativo.',
        'valor.max' => 'El valor es demasiado alto.',
    ];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'sede_id' => ['nullable', 'integer', Rule::exists('sedes', 'id')],
            'tipo_vehiculo' => ['required', 'string', Rule::exists('tipos_vehiculo', 'nombre')],
            'franja' => ['required', Rule::enum(NombreFranja::class)],
            'valor' => self::REGLAS_VALOR,
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sede_id.exists' => 'La sede seleccionada no existe.',
            'tipo_vehiculo.required' => 'Indica el tipo de vehículo.',
            'tipo_vehiculo.exists' => 'El tipo de vehículo no existe. Usa uno de GET /api/tipos-vehiculo, con el nombre exacto.',
            'franja.required' => 'Indica la franja.',
            'franja.enum' => 'La franja debe ser diurna o nocturna.',
            ...self::MENSAJES_VALOR,
        ];
    }
}
