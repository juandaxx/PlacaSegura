<?php

namespace App\Application\UseCases;

use App\Domain\Contracts\GestionUsuarios;
use App\Domain\Contracts\GestorTransacciones;
use App\Domain\Usuario\RolUsuario;
use App\Domain\Usuario\Usuario;
use App\Domain\Usuario\UsuarioRechazado;

/**
 * F-10: el administrador crea un usuario con su rol.
 */
final class CrearUsuario
{
    public function __construct(
        private readonly GestionUsuarios $usuarios,
        private readonly GestorTransacciones $transacciones,
    ) {}

    /**
     * @throws UsuarioRechazado
     */
    public function ejecutar(string $nombre, string $email, string $password, RolUsuario $rol, bool $activo = true): Usuario
    {
        return $this->transacciones->ejecutar(function () use ($nombre, $email, $password, $rol, $activo) {
            if ($this->usuarios->emailEnUso($email)) {
                throw UsuarioRechazado::emailEnUso($email);
            }

            return $this->usuarios->crear(new Usuario(null, $nombre, $email, $rol, $activo), $password);
        });
    }
}
