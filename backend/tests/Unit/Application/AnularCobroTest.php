<?php

namespace Tests\Unit\Application;

use App\Application\UseCases\AnularCobro;
use App\Domain\Cobro\AnulacionRechazada;
use App\Domain\Cobro\EstadoCobro;
use Closure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Tests\Dobles\RelojFijo;

class AnularCobroTest extends TestCase
{
    private const ADMINISTRADOR_ID = 7;

    private CobroRepositoryEnMemoria $repositorio;

    private AnularCobro $anularCobro;

    protected function setUp(): void
    {
        parent::setUp();

        $this->repositorio = new CobroRepositoryEnMemoria;
        $this->anularCobro = new AnularCobro($this->repositorio, new TransaccionInmediata, new RelojFijo('2026-11-20 10:30:00'));
    }

    public function test_anula_un_cobro_pendiente_y_registra_quien_cuando_y_por_que(): void
    {
        $this->repositorio->agregar(1);

        $cobro = $this->anularCobro->ejecutar(1, self::ADMINISTRADOR_ID, '  Cortesía autorizada por gerencia  ');

        $this->assertSame(EstadoCobro::Anulado, $cobro->estado);
        $this->assertSame(EstadoCobro::Anulado, $this->repositorio->cobros[1]->estado);
        $this->assertSame(self::ADMINISTRADOR_ID, $cobro->anulacion->usuarioId);
        $this->assertSame('Cortesía autorizada por gerencia', $cobro->anulacion->motivo);
        $this->assertSame('2026-11-20 10:30:00', $cobro->anulacion->fechaHora->format('Y-m-d H:i:s'));
    }

    public function test_anular_un_cobro_ya_anulado_lo_devuelve_y_conserva_el_motivo_original(): void
    {
        $this->repositorio->agregar(1);
        $this->anularCobro->ejecutar(1, self::ADMINISTRADOR_ID, 'Error de lectura de la placa');

        $cobro = $this->anularCobro->ejecutar(1, 99, 'Otro motivo distinto');

        $this->assertSame(EstadoCobro::Anulado, $cobro->estado);
        $this->assertSame('Error de lectura de la placa', $cobro->anulacion->motivo);
        $this->assertSame(self::ADMINISTRADOR_ID, $cobro->anulacion->usuarioId);
    }

    #[DataProvider('motivosInvalidos')]
    public function test_el_motivo_es_obligatorio(string $motivo): void
    {
        $this->repositorio->agregar(1);

        $this->assertRechazo(AnulacionRechazada::SIN_MOTIVO, fn () => $this->anularCobro->ejecutar(1, self::ADMINISTRADOR_ID, $motivo));
        $this->assertSame(EstadoCobro::Pendiente, $this->repositorio->cobros[1]->estado);
        $this->assertNull($this->repositorio->cobros[1]->anulacion);
    }

    #[DataProvider('estadosQueNoSeAnulan')]
    public function test_no_anula_un_cobro_que_no_esta_pendiente(EstadoCobro $estado): void
    {
        $this->repositorio->agregar(1, $estado);

        $this->assertRechazo(AnulacionRechazada::COBRO_NO_PENDIENTE, fn () => $this->anularCobro->ejecutar(1, self::ADMINISTRADOR_ID, 'Cortesía de gerencia'));
        $this->assertSame($estado, $this->repositorio->cobros[1]->estado);
    }

    public function test_rechaza_un_cobro_que_no_existe(): void
    {
        $this->assertRechazo(AnulacionRechazada::COBRO_NO_ENCONTRADO, fn () => $this->anularCobro->ejecutar(99, self::ADMINISTRADOR_ID, 'Cortesía de gerencia'));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function motivosInvalidos(): array
    {
        return [
            'vacio' => [''],
            'solo espacios' => ['     '],
            'muy corto' => ['ok'],
            'muy largo' => [str_repeat('x', 256)],
        ];
    }

    /**
     * @return array<string, array{EstadoCobro}>
     */
    public static function estadosQueNoSeAnulan(): array
    {
        return [
            'pagado' => [EstadoCobro::Pagado],
            'vencido' => [EstadoCobro::Vencido],
        ];
    }

    private function assertRechazo(string $motivoEsperado, Closure $accion): void
    {
        try {
            $accion();
        } catch (AnulacionRechazada $rechazo) {
            $this->assertSame($motivoEsperado, $rechazo->motivo);

            return;
        }

        $this->fail("Se esperaba AnulacionRechazada con motivo {$motivoEsperado}.");
    }
}
