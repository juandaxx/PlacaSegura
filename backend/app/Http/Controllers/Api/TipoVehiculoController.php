<?php

namespace App\Http\Controllers\Api;

use App\Domain\Contracts\TipoVehiculoRepository;
use App\Http\Controllers\Controller;
use App\Http\Resources\TipoVehiculoResource;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Catalogo de tipos de vehiculo. Las pantallas lo usan para no escribir los
 * nombres a mano: deben enviarse tal como estan en la base (por ejemplo "Carro").
 */
class TipoVehiculoController extends Controller
{
    /**
     * GET /api/tipos-vehiculo (operador y administrador)
     */
    public function index(TipoVehiculoRepository $tipos): AnonymousResourceCollection
    {
        return TipoVehiculoResource::collection($tipos->todos());
    }
}
