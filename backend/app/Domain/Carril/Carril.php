<?php

namespace App\Domain\Carril;

/**
 * Carril de una sede donde la camara lee las placas.
 */
final class Carril
{
    public function __construct(
        public readonly int $id,
        public readonly int $sedeId,
        public readonly string $nombre,
        public readonly TipoCarril $tipo,
    ) {}
}
