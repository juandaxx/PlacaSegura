<?php

namespace App\Application\UseCases;

use App\Domain\Contracts\GestionUsuarios;
use App\Domain\Contracts\GestorTransacciones;
use App\Domain\Usuario\CambiosUsuario;
use App\Domain\Usuario\PoliticaAdministradores;
use App\Domain\Usuario\Usuario;
use App\Domain\Usuario\UsuarioRechazado;

/**
 * F-10: el administrador edita un usuario o lo desactiva.
 *
 * Si el usuario queda inactivo o cambia su contraseña, se cierran sus
 * sesiones abiertas y debe volver a iniciar sesion.
 */
final class ActualizarUsuario
{
    public function __construct(
        private readonly GestionUsuarios $usuarios,
        private readonly PoliticaAdministradores $politica,
        private readonly GestorTransacciones $transacciones,
    ) {}

    /**
     * @param  int  $editorId  Administrador que hace el cambio.
     *
     * @throws UsuarioRechazado
     */
    public function ejecutar(int $usuarioId, int $editorId, CambiosUsuario $cambios): Usuario
    {
        return $this->transacciones->ejecutar(function () use ($usuarioId, $editorId, $cambios) {
            $actual = $this->usuarios->obtenerParaActualizar($usuarioId)
                ?? throw UsuarioRechazado::noEncontrado($usuarioId);

            $nuevo = $actual->con($cambios);

            if ($nuevo->email !== $actual->email && $this->usuarios->emailEnUso($nuevo->email, $usuarioId)) {
                throw UsuarioRechazado::emailEnUso($nuevo->email);
            }

            $this->politica->validarCambio($actual, $nuevo, $editorId, $this->usuarios->contarAdministradoresActivos());

            $guardado = $this->usuarios->actualizar($nuevo, $cambios->password);

            if (! $guardado->activo || $cambios->password !== null) {
                $this->usuarios->revocarSesiones($usuarioId);
            }

            return $guardado;
        });
    }
}
