<?php

namespace App\Infrastructure\Repositories;

use App\Domain\Comun\Pagina;
use App\Domain\Contracts\GestionUsuarios;
use App\Domain\Usuario\RolUsuario;
use App\Domain\Usuario\Usuario;
use App\Domain\Usuario\UsuarioRechazado;
use App\Models\User as UsuarioModelo;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * Usuarios con el modelo Eloquent. La contraseña se guarda con hash gracias
 * al cast "hashed" del modelo; nunca sale del repositorio.
 */
final class EloquentUsuarioRepository implements GestionUsuarios
{
    public function listar(int $pagina, int $porPagina): Pagina
    {
        $resultado = UsuarioModelo::orderBy('nombre')
            ->orderBy('id')
            ->paginate(perPage: $porPagina, page: $pagina);

        return Paginacion::aPagina($resultado, $this->aUsuario(...));
    }

    public function obtenerParaActualizar(int $id): ?Usuario
    {
        $modelo = UsuarioModelo::lockForUpdate()->find($id);

        return $modelo === null ? null : $this->aUsuario($modelo);
    }

    public function emailEnUso(string $email, ?int $exceptoUsuarioId = null): bool
    {
        return UsuarioModelo::where('email', $email)
            ->when($exceptoUsuarioId !== null, fn (Builder $consulta) => $consulta->whereKeyNot($exceptoUsuarioId))
            ->exists();
    }

    public function contarAdministradoresActivos(): int
    {
        // PostgreSQL no admite FOR UPDATE con COUNT: se bloquean las filas y se cuentan aqui.
        return UsuarioModelo::where('rol', RolUsuario::Administrador->value)
            ->where('activo', true)
            ->lockForUpdate()
            ->pluck('id')
            ->count();
    }

    public function crear(Usuario $usuario, string $password): Usuario
    {
        try {
            $modelo = UsuarioModelo::create([
                'nombre' => $usuario->nombre,
                'email' => $usuario->email,
                'password' => $password,
                'rol' => $usuario->rol->value,
                'activo' => $usuario->activo,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw UsuarioRechazado::emailEnUso($usuario->email);
        }

        return $this->aUsuario($modelo);
    }

    public function actualizar(Usuario $usuario, ?string $password): Usuario
    {
        $modelo = UsuarioModelo::findOrFail($usuario->id);
        $modelo->fill([
            'nombre' => $usuario->nombre,
            'email' => $usuario->email,
            'rol' => $usuario->rol->value,
            'activo' => $usuario->activo,
        ]);

        if ($password !== null) {
            $modelo->password = $password;
        }

        try {
            $modelo->save();
        } catch (UniqueConstraintViolationException) {
            throw UsuarioRechazado::emailEnUso($usuario->email);
        }

        return $this->aUsuario($modelo);
    }

    public function revocarSesiones(int $usuarioId): void
    {
        DB::table('tokens_acceso')->where('usuario_id', $usuarioId)->delete();
    }

    private function aUsuario(UsuarioModelo $modelo): Usuario
    {
        return new Usuario(
            id: (int) $modelo->id,
            nombre: $modelo->nombre,
            email: $modelo->email,
            rol: RolUsuario::from($modelo->rol),
            activo: (bool) $modelo->activo,
        );
    }
}
