<?php

namespace App\Domain\Contracts;

use App\Domain\Carril\Carril;
use App\Domain\Carril\TipoCarril;

/**
 * Consulta y alta de los carriles de cada sede.
 */
interface GestionCarriles
{
    /**
     * Carriles de la sede por id; todos si no se indica el tipo.
     *
     * @return list<Carril>
     */
    public function listar(int $sedeId, ?TipoCarril $tipo = null): array;

    /**
     * Bloquea la sede hasta el fin de la transaccion, para que dos altas
     * simultaneas no repitan el nombre. Devuelve false si la sede no existe.
     */
    public function bloquearSede(int $sedeId): bool;

    /**
     * El nombre ya lo usa otro carril de la sede, sin importar mayusculas.
     */
    public function nombreEnUso(int $sedeId, string $nombre): bool;

    public function crear(int $sedeId, string $nombre, TipoCarril $tipo): Carril;
}
