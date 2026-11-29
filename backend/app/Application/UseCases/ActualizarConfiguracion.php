<?php

namespace App\Application\UseCases;

use App\Domain\Configuracion\ParametrosOperacion;
use App\Domain\Contracts\ConsultaConfiguracion;
use App\Domain\Contracts\GestionConfiguracion;

/**
 * El administrador ajusta el umbral de confianza del LPR y la alerta de
 * capacidad. Los cambios se aplican desde la siguiente lectura o consulta.
 */
final class ActualizarConfiguracion
{
    public function __construct(
        private readonly GestionConfiguracion $gestion,
        private readonly ConsultaConfiguracion $consulta,
    ) {}

    public function ejecutar(float $umbralConfianza, int $umbralAlertaCapacidad): ParametrosOperacion
    {
        $this->gestion->guardar($umbralConfianza, $umbralAlertaCapacidad);

        return $this->consulta->parametros();
    }
}
