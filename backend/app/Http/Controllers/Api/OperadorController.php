<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;

class OperadorController extends Controller
{
    public function index()
    {
        return User::query()
            ->where('activo', true)
            ->where('rol', 'operador')
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'rol']);
    }
}
