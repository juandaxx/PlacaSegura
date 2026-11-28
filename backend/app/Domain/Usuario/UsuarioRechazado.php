<?php

namespace App\Domain\Usuario;

use DomainException;

/**
 * Regla que impide crear o modificar un usuario.
 */
final class UsuarioRechazado extends DomainException
{
    public const NO_ENCONTRADO = 'usuario_no_encontrado';

    public const EMAIL_EN_USO = 'email_en_uso';

    public const PROPIA_ADMINISTRACION = 'propia_administracion';

    public const ULTIMO_ADMINISTRADOR = 'ultimo_administrador';

    private function __construct(public readonly string $motivo, string $mensaje)
    {
        parent::__construct($mensaje);
    }

    public static function noEncontrado(int $usuarioId): self
    {
        return new self(self::NO_ENCONTRADO, "El usuario {$usuarioId} no existe.");
    }

    public static function emailEnUso(string $email): self
    {
        return new self(self::EMAIL_EN_USO, "El correo {$email} ya está registrado.");
    }

    public static function propiaAdministracion(): self
    {
        return new self(
            self::PROPIA_ADMINISTRACION,
            'No puedes desactivarte ni quitarte el rol de administrador a ti mismo.',
        );
    }

    public static function ultimoAdministrador(): self
    {
        return new self(self::ULTIMO_ADMINISTRADOR, 'Debe quedar al menos un administrador activo.');
    }
}
