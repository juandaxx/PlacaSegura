<?php

namespace App\Http\Controllers\Api;

use App\Application\UseCases\CrearCarril;
use App\Domain\Carril\CarrilRechazado;
use App\Domain\Carril\TipoCarril;
use App\Domain\Contracts\GestionCarriles;
use App\Http\Controllers\Controller;
use App\Http\Requests\CrearCarrilRequest;
use App\Http\Resources\CarrilResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Carriles de cada sede. Solo traduce HTTP.
 */
class CarrilController extends Controller
{
    /**
     * GET /api/carriles?sede_id=&tipo= (operador y administrador)
     *
     * Sin tipo devuelve los de entrada y los de salida. Responde un arreglo sin "data".
     */
    public function index(Request $request, GestionCarriles $carriles): JsonResponse
    {
        $filtros = $request->validate([
            'sede_id' => ['required', 'integer', Rule::exists('sedes', 'id')],
            'tipo' => ['nullable', Rule::enum(TipoCarril::class)],
        ]);

        $lista = $carriles->listar((int) $filtros['sede_id'], TipoCarril::tryFrom((string) ($filtros['tipo'] ?? '')));

        return response()->json(array_map(
            fn ($carril) => (new CarrilResource($carril))->resolve($request),
            $lista,
        ));
    }

    /**
     * POST /api/carriles (administrador)
     */
    public function store(CrearCarrilRequest $request, CrearCarril $crearCarril): JsonResponse
    {
        try {
            $carril = $crearCarril->ejecutar(
                sedeId: $request->integer('sede_id'),
                nombre: $request->string('nombre')->value(),
                tipo: $request->tipo(),
            );
        } catch (CarrilRechazado $rechazo) {
            if ($rechazo->motivo === CarrilRechazado::NOMBRE_EN_USO) {
                throw ValidationException::withMessages(['nombre' => $rechazo->getMessage()]);
            }

            return response()->json(['message' => $rechazo->getMessage()], 404);
        }

        return (new CarrilResource($carril))->response()->setStatusCode(201);
    }
}
