<?php

namespace App\Domain\Usuario;

/**
 * Evita que el sistema quede sin quien lo administre (F-10):
 * - un administrador no puede desactivarse ni quitarse el rol a sí mismo;
 * - siempre debe quedar al menos un administrador activo.
 */
final class PoliticaAdministradores
{
    /**
     * @param  int  $administradoresActivos  Administradores activos antes del cambio, incluido el editado.
     *
     * @throws UsuarioRechazado
     */
    public function validarCambio(Usuario $actual, Usuario $nuevo, int $editorId, int $administradoresActivos): void
    {
        $dejaDeAdministrar = $actual->esAdministradorActivo() && ! $nuevo->esAdministradorActivo();

        if (! $dejaDeAdministrar) {
            return;
        }

        if ($actual->id === $editorId) {
            throw UsuarioRechazado::propiaAdministracion();
        }

        if ($administradoresActivos <= 1) {
            throw UsuarioRechazado::ultimoAdministrador();
        }
    }
}
