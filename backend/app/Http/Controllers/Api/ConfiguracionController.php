<?php

namespace App\Http\Controllers\Api;

use App\Application\UseCases\ActualizarConfiguracion;
use App\Domain\Contracts\ConsultaConfiguracion;
use App\Http\Controllers\Controller;
use App\Http\Requests\ActualizarConfiguracionRequest;
use App\Http\Resources\ConfiguracionResource;

/**
 * Valores de operacion: umbral de confianza, inicio del dia operativo y alerta
 * de capacidad. Solo traduce HTTP.
 */
class ConfiguracionController extends Controller
{
    /**
     * GET /api/configuracion (operador y administrador)
     */
    public function show(ConsultaConfiguracion $configuracion): ConfiguracionResource
    {
        return new ConfiguracionResource($configuracion->parametros());
    }

    /**
     * PUT /api/configuracion (administrador)
     */
    public function update(ActualizarConfiguracionRequest $request, ActualizarConfiguracion $actualizar): ConfiguracionResource
    {
        return new ConfiguracionResource($actualizar->ejecutar(
            umbralConfianza: $request->umbralConfianza(),
            umbralAlertaCapacidad: $request->umbralAlertaCapacidad(),
        ));
    }
}
