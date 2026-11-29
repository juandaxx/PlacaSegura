<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\NormalizaPlaca;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Consulta del vehiculo en el carril de salida (GET /api/accesos/estancia?placa=&sede_id=).
 */
class ConsultarEstanciaRequest extends FormRequest
{
    use NormalizaPlaca;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'placa' => ['required', 'string', 'max:10'],
            'sede_id' => ['required', 'integer', Rule::exists('sedes', 'id')],
        ];
    }

    public function placa(): string
    {
        return $this->string('placa')->value();
    }

    public function sedeId(): int
    {
        return $this->integer('sede_id');
    }
}
