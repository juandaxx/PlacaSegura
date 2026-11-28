<?php

namespace Tests\Concerns;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Inicia sesion por la API (POST /api/auth/login) y envia el token en las
 * peticiones siguientes de la prueba.
 */
trait IniciaSesion
{
    protected const PASSWORD_PRUEBA = 'password';

    /**
     * Crea un usuario activo con el rol indicado e inicia sesion con el.
     *
     * @return int Id del usuario.
     */
    protected function iniciarSesionComo(string $rol): int
    {
        $email = $rol.'.'.Str::lower(Str::random(6)).'@placasegura.test';

        $usuarioId = DB::table('usuarios')->insertGetId([
            'nombre' => ucfirst($rol).' de prueba',
            'email' => $email,
            'password' => Hash::make(self::PASSWORD_PRUEBA),
            'rol' => $rol,
            'activo' => true,
        ]);

        $this->withToken($this->tokenDe($email, self::PASSWORD_PRUEBA));

        return $usuarioId;
    }

    protected function tokenDe(string $email, string $password): string
    {
        return $this->postJson('/api/auth/login', ['email' => $email, 'password' => $password])
            ->assertOk()
            ->json('token');
    }
}
