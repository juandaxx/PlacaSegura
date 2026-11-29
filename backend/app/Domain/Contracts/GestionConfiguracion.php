<?php

namespace App\Domain\Contracts;

/**
 * Escritura de los valores de operacion que el administrador puede ajustar.
 */
interface GestionConfiguracion
{
    /**
     * @param  float  $umbralConfianza  De 0 a 1.
     * @param  int  $umbralAlertaCapacidad  Porcentaje entero de 50 a 100.
     */
    public function guardar(float $umbralConfianza, int $umbralAlertaCapacidad): void;
}
