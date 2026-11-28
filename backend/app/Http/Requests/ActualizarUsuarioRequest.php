<?php

namespace App\Http\Requests;

use App\Domain\Usuario\CambiosUsuario;
use App\Domain\Usuario\RolUsuario;
use App\Http\Requests\Concerns\NormalizaEmail;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Cambios de un usuario (PUT /api/usuarios/{id}). Solo se cambian los campos
 * que se envian; "activo": false lo desactiva.
 */
class ActualizarUsuarioRequest extends FormRequest
{
    use NormalizaEmail;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'nombre' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:150',
                Rule::unique('usuarios', 'email')->ignore($this->route('usuario')),
            ],
            'password' => ['sometimes', 'required', ...CrearUsuarioRequest::REGLAS_PASSWORD],
            'rol' => ['sometimes', 'required', Rule::enum(RolUsuario::class)],
            'activo' => ['sometimes', 'required', 'boolean'],
        ];
    }

    public function cambios(): CambiosUsuario
    {
        return new CambiosUsuario(
            nombre: $this->has('nombre') ? $this->string('nombre')->value() : null,
            email: $this->has('email') ? $this->string('email')->value() : null,
            password: $this->has('password') ? $this->string('password')->value() : null,
            rol: $this->has('rol') ? $this->enum('rol', RolUsuario::class) : null,
            activo: $this->has('activo') ? $this->boolean('activo') : null,
        );
    }
}
