<?php

namespace App\Domain\Usuario;

/**
 * Campos que se quieren cambiar de un usuario. Un campo en null no cambia.
 */
final class CambiosUsuario
{
    public function __construct(
        public readonly ?string $nombre = null,
        public readonly ?string $email = null,
        public readonly ?string $password = null,
        public readonly ?RolUsuario $rol = null,
        public readonly ?bool $activo = null,
    ) {}
}
