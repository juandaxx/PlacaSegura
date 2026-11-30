<?php

namespace App\Domain\Cobro;

use DateTimeImmutable;

/**
 * Registro de auditoria de una anulacion: quien la hizo, cuando y por que.
 */
final class Anulacion
{
    public const LARGO_MINIMO_MOTIVO = 5;

    public const LARGO_MAXIMO_MOTIVO = 255;

    public function __construct(
        public readonly int $usuarioId,
        public readonly string $motivo,
        public readonly DateTimeImmutable $fechaHora,
        /** Se conoce al leer el registro; al crearlo basta el id. */
        public readonly ?string $usuarioNombre = null,
    ) {}
}
