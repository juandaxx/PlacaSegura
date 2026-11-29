<?php

namespace App\Http\Requests;

use App\Domain\Carril\TipoCarril;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Carril nuevo de una sede (POST /api/carriles).
 *
 * Ejemplo: {"sede_id": 2, "nombre": "Entrada 1", "tipo": "entrada"}
 */
class CrearCarrilRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'sede_id' => ['required', 'integer', Rule::exists('sedes', 'id')],
            'nombre' => ['required', 'string', 'max:50'],
            'tipo' => ['required', Rule::enum(TipoCarril::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sede_id.required' => 'Indica la sede del carril.',
            'sede_id.exists' => 'La sede seleccionada no existe.',
            'nombre.required' => 'Indica el nombre del carril.',
            'nombre.max' => 'El nombre del carril admite hasta 50 caracteres.',
            'tipo.required' => 'Indica si el carril es de entrada o de salida.',
            'tipo.enum' => 'El tipo del carril debe ser entrada o salida.',
        ];
    }

    public function tipo(): TipoCarril
    {
        return $this->enum('tipo', TipoCarril::class);
    }
}
