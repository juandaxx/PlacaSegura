<?php

namespace App\Application\UseCases;

use App\Domain\Carril\Carril;
use App\Domain\Carril\CarrilRechazado;
use App\Domain\Carril\TipoCarril;
use App\Domain\Contracts\GestionCarriles;
use App\Domain\Contracts\GestorTransacciones;

/**
 * El administrador agrega un carril de entrada o de salida a una sede. El
 * nombre no se repite dentro de la sede (sin importar mayusculas), para que el
 * operador distinga los carriles al elegirlos.
 */
final class CrearCarril
{
    public function __construct(
        private readonly GestionCarriles $carriles,
        private readonly GestorTransacciones $transacciones,
    ) {}

    /**
     * @throws CarrilRechazado
     */
    public function ejecutar(int $sedeId, string $nombre, TipoCarril $tipo): Carril
    {
        $nombre = trim($nombre);

        return $this->transacciones->ejecutar(function () use ($sedeId, $nombre, $tipo) {
            if (! $this->carriles->bloquearSede($sedeId)) {
                throw CarrilRechazado::sedeNoEncontrada($sedeId);
            }

            if ($this->carriles->nombreEnUso($sedeId, $nombre)) {
                throw CarrilRechazado::nombreEnUso($nombre);
            }

            return $this->carriles->crear($sedeId, $nombre, $tipo);
        });
    }
}
