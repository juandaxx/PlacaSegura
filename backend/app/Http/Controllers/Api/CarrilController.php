<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Carril;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CarrilController extends Controller
{
    public function index(Request $request)
    {
        $filtros = $request->validate([
            'sede_id' => ['required', 'integer', Rule::exists('sedes', 'id')],
            'tipo' => ['required', Rule::in(['entrada', 'salida'])],
        ]);

        return Carril::query()
            ->where('sede_id', $filtros['sede_id'])
            ->where('tipo', $filtros['tipo'])
            ->orderBy('id')
            ->get(['id', 'sede_id', 'nombre', 'tipo']);
    }
}
