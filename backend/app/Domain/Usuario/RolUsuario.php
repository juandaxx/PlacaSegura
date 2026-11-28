<?php

namespace App\Domain\Usuario;

/**
 * Roles del sistema (F-10). Columna usuarios.rol.
 */
enum RolUsuario: string
{
    case Operador = 'operador';
    case Administrador = 'administrador';
}
