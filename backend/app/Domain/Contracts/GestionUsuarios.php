<?php

namespace App\Domain\Contracts;

use App\Domain\Comun\Pagina;
use App\Domain\Usuario\Usuario;

/**
 * Administracion de usuarios (F-10).
 */
interface GestionUsuarios
{
    /**
     * Usuarios ordenados por nombre.
     *
     * @return Pagina<Usuario>
     */
    public function listar(int $pagina, int $porPagina): Pagina;

    /**
     * Obtiene el usuario bloqueandolo hasta que termine la transaccion en curso.
     */
    public function obtenerParaActualizar(int $id): ?Usuario;

    public function emailEnUso(string $email, ?int $exceptoUsuarioId = null): bool;

    /**
     * Administradores activos, bloqueados hasta que termine la transaccion para
     * que dos cambios simultaneos no dejen el sistema sin administradores.
     */
    public function contarAdministradoresActivos(): int;

    public function crear(Usuario $usuario, string $password): Usuario;

    /**
     * @param  string|null  $password  Contraseña nueva; null para no cambiarla.
     */
    public function actualizar(Usuario $usuario, ?string $password): Usuario;

    /**
     * Cierra todas las sesiones abiertas del usuario.
     */
    public function revocarSesiones(int $usuarioId): void;
}
