<?php

namespace App\Http\Controllers\Api;

use App\Application\Services\ServicioAcceso;
use App\Application\UseCases\ConsultarEstancia;
use App\Domain\Acceso\AccesoRechazado;
use App\Http\Controllers\Api\Concerns\RespondeResultadoAcceso;
use App\Http\Controllers\Controller;
use App\Http\Requests\ConsultarEstanciaRequest;
use App\Http\Requests\RegistrarIngresoRequest;
use App\Http\Requests\RegistrarSalidaRequest;
use App\Http\Resources\EstanciaResource;
use Illuminate\Http\JsonResponse;

/**
 * Carril de entrada y salida (F-01, F-02, F-03, F-05, F-07). Solo traduce
 * HTTP: las reglas viven en ServicioAcceso.
 */
class AccesoController extends Controller
{
    use RespondeResultadoAcceso;

    /**
     * POST /api/accesos/ingreso (operador)
     */
    public function ingreso(RegistrarIngresoRequest $request, ServicioAcceso $acceso): JsonResponse
    {
        return $this->responderAcceso(fn () => $acceso->registrarIngreso($request->lectura()));
    }

    /**
     * POST /api/accesos/salida (operador)
     */
    public function salida(RegistrarSalidaRequest $request, ServicioAcceso $acceso): JsonResponse
    {
        return $this->responderAcceso(fn () => $acceso->registrarSalida($request->lectura()));
    }

    /**
     * GET /api/accesos/estancia?placa=&sede_id= (operador)
     */
    public function estancia(ConsultarEstanciaRequest $request, ConsultarEstancia $consultar): JsonResponse
    {
        try {
            $estancia = $consultar->ejecutar($request->placa(), $request->sedeId());
        } catch (AccesoRechazado $rechazo) {
            return response()->json(['message' => $rechazo->getMessage()], 404);
        }

        return (new EstanciaResource($estancia))->response();
    }
}
