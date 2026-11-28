<?php

namespace App\Domain\Usuario;

/**
 * Usuario del sistema. La contraseña nunca forma parte de la entidad.
 */
final class Usuario
{
    public function __construct(
        public readonly ?int $id,
        public readonly string $nombre,
        public readonly string $email,
        public readonly RolUsuario $rol,
        public readonly bool $activo,
    ) {}

    public function esAdministradorActivo(): bool
    {
        return $this->activo && $this->rol === RolUsuario::Administrador;
    }

    public function con(CambiosUsuario $cambios): self
    {
        return new self(
            $this->id,
            $cambios->nombre ?? $this->nombre,
            $cambios->email ?? $this->email,
            $cambios->rol ?? $this->rol,
            $cambios->activo ?? $this->activo,
        );
    }
}
