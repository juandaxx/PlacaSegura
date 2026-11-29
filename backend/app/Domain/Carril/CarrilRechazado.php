<?php

namespace App\Domain\Carril;

use DomainException;

/**
 * El carril no se puede crear.
 */
final class CarrilRechazado extends DomainException
{
    public const SEDE_NO_ENCONTRADA = 'sede_no_encontrada';

    public const NOMBRE_EN_USO = 'nombre_en_uso';

    private function __construct(public readonly string $motivo, string $mensaje)
    {
        parent::__construct($mensaje);
    }

    public static function sedeNoEncontrada(int $sedeId): self
    {
        return new self(self::SEDE_NO_ENCONTRADA, "La sede {$sedeId} no existe.");
    }

    public static function nombreEnUso(string $nombre): self
    {
        return new self(self::NOMBRE_EN_USO, "Ya existe un carril llamado \"{$nombre}\" en esta sede.");
    }
}
