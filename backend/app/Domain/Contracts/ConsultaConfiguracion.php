<?php

namespace App\Domain\Contracts;

use App\Domain\Configuracion\ParametrosOperacion;

/**
 * Lectura de todos los valores de operacion (pantalla de configuracion y dashboard).
 */
interface ConsultaConfiguracion
{
    public function parametros(): ParametrosOperacion;
}
