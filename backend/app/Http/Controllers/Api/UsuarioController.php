<?php

namespace App\Http\Controllers\Api;

use App\Application\UseCases\ActualizarUsuario;
use App\Application\UseCases\CrearUsuario;
use App\Domain\Contracts\GestionUsuarios;
use App\Domain\Usuario\RolUsuario;
use App\Domain\Usuario\UsuarioRechazado;
use App\Http\Controllers\Controller;
use App\Http\Requests\ActualizarUsuarioRequest;
use App\Http\Requests\CrearUsuarioRequest;
use App\Http\Requests\ListadoRequest;
use App\Http\Resources\UsuarioResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

/**
 * Administracion de usuarios (F-10). Todas las rutas son solo para el
 * administrador. Solo traduce HTTP: las reglas viven en los casos de uso.
 */
class UsuarioController extends Controller
{
    /**
     * GET /api/usuarios?page=&per_page=
     */
    public function index(ListadoRequest $request, GestionUsuarios $usuarios): AnonymousResourceCollection
    {
        $pagina = $usuarios->listar($request->pagina(), $request->porPagina());

        return UsuarioResource::collection($request->paginador($pagina));
    }

    /**
     * POST /api/usuarios
     */
    public function store(CrearUsuarioRequest $request, CrearUsuario $crearUsuario): JsonResponse
    {
        try {
            $usuario = $crearUsuario->ejecutar(
                nombre: $request->string('nombre')->value(),
                email: $request->string('email')->value(),
                password: $request->string('password')->value(),
                rol: $request->enum('rol', RolUsuario::class),
                activo: $request->boolean('activo', true),
            );
        } catch (UsuarioRechazado $rechazo) {
            return $this->respuestaRechazo($rechazo);
        }

        return (new UsuarioResource($usuario))->response()->setStatusCode(201);
    }

    /**
     * PUT /api/usuarios/{id}
     */
    public function update(int $usuario, ActualizarUsuarioRequest $request, ActualizarUsuario $actualizarUsuario): JsonResponse
    {
        try {
            $actualizado = $actualizarUsuario->ejecutar(
                usuarioId: $usuario,
                editorId: (int) $request->user()->getAuthIdentifier(),
                cambios: $request->cambios(),
            );
        } catch (UsuarioRechazado $rechazo) {
            return $this->respuestaRechazo($rechazo);
        }

        return (new UsuarioResource($actualizado))->response();
    }

    private function respuestaRechazo(UsuarioRechazado $rechazo): JsonResponse
    {
        if ($rechazo->motivo === UsuarioRechazado::EMAIL_EN_USO) {
            throw ValidationException::withMessages(['email' => $rechazo->getMessage()]);
        }

        $estado = $rechazo->motivo === UsuarioRechazado::NO_ENCONTRADO ? 404 : 409;

        return response()->json(['message' => $rechazo->getMessage()], $estado);
    }
}
