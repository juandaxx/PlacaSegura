<?php

namespace Tests\Unit\Domain\Usuario;

use App\Domain\Usuario\CambiosUsuario;
use App\Domain\Usuario\PoliticaAdministradores;
use App\Domain\Usuario\RolUsuario;
use App\Domain\Usuario\Usuario;
use App\Domain\Usuario\UsuarioRechazado;
use Closure;
use PHPUnit\Framework\TestCase;

class PoliticaAdministradoresTest extends TestCase
{
    private const EDITOR = 1;

    private const OTRO_ADMINISTRADOR = 2;

    public function test_permite_cambios_que_no_quitan_la_administracion(): void
    {
        $this->validar(self::EDITOR, new CambiosUsuario(nombre: 'Nuevo nombre'), administradoresActivos: 1);

        $this->addToAssertionCount(1);
    }

    public function test_permite_desactivar_a_otro_administrador_si_quedan_mas(): void
    {
        $this->validar(self::OTRO_ADMINISTRADOR, new CambiosUsuario(activo: false), administradoresActivos: 2);

        $this->addToAssertionCount(1);
    }

    public function test_un_administrador_no_puede_desactivarse_a_si_mismo(): void
    {
        $this->assertRechazo(
            UsuarioRechazado::PROPIA_ADMINISTRACION,
            fn () => $this->validar(self::EDITOR, new CambiosUsuario(activo: false), administradoresActivos: 3),
        );
    }

    public function test_un_administrador_no_puede_quitarse_el_rol(): void
    {
        $this->assertRechazo(
            UsuarioRechazado::PROPIA_ADMINISTRACION,
            fn () => $this->validar(self::EDITOR, new CambiosUsuario(rol: RolUsuario::Operador), administradoresActivos: 3),
        );
    }

    public function test_siempre_queda_al_menos_un_administrador_activo(): void
    {
        // Caso de dos cambios simultaneos: al bloquear las filas, el segundo ve un solo administrador.
        $this->assertRechazo(
            UsuarioRechazado::ULTIMO_ADMINISTRADOR,
            fn () => $this->validar(self::OTRO_ADMINISTRADOR, new CambiosUsuario(activo: false), administradoresActivos: 1),
        );
    }

    private function validar(int $usuarioId, CambiosUsuario $cambios, int $administradoresActivos): void
    {
        $actual = new Usuario($usuarioId, 'Administrador', "admin{$usuarioId}@placasegura.test", RolUsuario::Administrador, true);

        (new PoliticaAdministradores)->validarCambio($actual, $actual->con($cambios), self::EDITOR, $administradoresActivos);
    }

    private function assertRechazo(string $motivoEsperado, Closure $accion): void
    {
        try {
            $accion();
        } catch (UsuarioRechazado $rechazo) {
            $this->assertSame($motivoEsperado, $rechazo->motivo);

            return;
        }

        $this->fail("Se esperaba UsuarioRechazado con motivo {$motivoEsperado}.");
    }
}
