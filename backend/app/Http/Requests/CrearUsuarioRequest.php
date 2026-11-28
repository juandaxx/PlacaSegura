<?php

namespace App\Http\Requests;

use App\Domain\Usuario\RolUsuario;
use App\Http\Requests\Concerns\NormalizaEmail;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Datos para crear un usuario (POST /api/usuarios).
 */
class CrearUsuarioRequest extends FormRequest
{
    use NormalizaEmail;

    /**
     * Reglas de la contraseña; las reutiliza ActualizarUsuarioRequest.
     * 72 es el maximo de caracteres que bcrypt tiene en cuenta.
     */
    public const REGLAS_PASSWORD = ['string', 'min:8', 'max:72'];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150', Rule::unique('usuarios', 'email')],
            'password' => ['required', ...self::REGLAS_PASSWORD],
            'rol' => ['required', Rule::enum(RolUsuario::class)],
            'activo' => ['sometimes', 'boolean'],
        ];
    }
}
