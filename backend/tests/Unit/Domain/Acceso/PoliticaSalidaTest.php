<?php

namespace Tests\Unit\Domain\Acceso;

use App\Domain\Acceso\MotivoAcceso;
use App\Domain\Acceso\PoliticaSalida;
use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Tarifa\NombreFranja;
use App\Domain\Tarifa\Tarifa;
use App\Domain\Tiempo\DiaOperativo;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class PoliticaSalidaTest extends TestCase
{
    private PoliticaSalida $politica;

    protected function setUp(): void
    {
        $this->politica = new PoliticaSalida(new DiaOperativo('06:00'));
    }

    public function test_sin_cobro_la_barrera_abre(): void
    {
        $decision = $this->politica->decidir(null, [], $this->momento('2026-11-20 10:00'));

        $this->assertSame(MotivoAcceso::Ok, $decision->motivo);
        $this->assertNull($decision->cobro);
    }

    public function test_un_cobro_pendiente_con_valor_no_deja_salir(): void
    {
        $cobro = $this->cobro(1, EstadoCobro::Pendiente);
        $decision = $this->politica->decidir($cobro, [$cobro], $this->momento('2026-11-20 10:00'));

        $this->assertSame(MotivoAcceso::CobroPendiente, $decision->motivo);
        $this->assertSame($cobro, $decision->cobro);
        $this->assertFalse($decision->motivo->abreBarrera());
    }

    public function test_un_cobro_pendiente_en_cero_no_se_paga(): void
    {
        $cobro = $this->cobro(1, EstadoCobro::Pendiente, '0.00');

        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($cobro, [$cobro], $this->momento('2026-11-20 10:00'))->motivo);
    }

    public function test_el_pago_del_dia_es_pase_vigente_hasta_el_fin_del_dia_operativo(): void
    {
        $cobro = $this->cobro(1, EstadoCobro::Pagado);

        // 05:00 del 21 todavia es el dia operativo del 20.
        $decision = $this->politica->decidir($cobro, [], $this->momento('2026-11-21 05:00'));
        $this->assertSame(MotivoAcceso::PaseVigente, $decision->motivo);
        $this->assertSame('2026-11-21 05:59:59', $this->politica->paseVigenteHasta($cobro)->format('Y-m-d H:i:s'));
    }

    public function test_un_pago_de_otro_dia_operativo_ya_no_es_pase(): void
    {
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($this->cobro(1, EstadoCobro::Pagado), [], $this->momento('2026-11-21 07:00'))->motivo);
    }

    public function test_un_cobro_anulado_deja_salir(): void
    {
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($this->cobro(1, EstadoCobro::Anulado), [], $this->momento('2026-11-20 10:00'))->motivo);
    }

    public function test_pagar_el_ultimo_cobro_no_borra_una_deuda_anterior(): void
    {
        // RN-06: pago el cobro del 21, pero el del 20 sigue pendiente.
        $pagadoHoy = $this->cobro(2, EstadoCobro::Pagado, dia: '2026-11-21');
        $pendienteAyer = $this->cobro(1, EstadoCobro::Pendiente, dia: '2026-11-20');

        $decision = $this->politica->decidir($pagadoHoy, [$pendienteAyer], $this->momento('2026-11-21 09:00'));

        $this->assertSame(MotivoAcceso::CobroPendiente, $decision->motivo);
        $this->assertSame($pendienteAyer, $decision->cobro);
    }

    public function test_con_varias_deudas_informa_la_mas_reciente(): void
    {
        $hoy = $this->cobro(3, EstadoCobro::Pendiente, dia: '2026-11-22');
        $ayer = $this->cobro(2, EstadoCobro::Pendiente, dia: '2026-11-21');

        $decision = $this->politica->decidir($hoy, [$hoy, $ayer], $this->momento('2026-11-22 09:00'));

        $this->assertSame($hoy, $decision->cobro);
    }

    private function cobro(int $id, EstadoCobro $estado, string $valor = '5000.00', string $dia = '2026-11-20'): Cobro
    {
        return new Cobro(
            id: $id,
            sedeId: 1,
            placa: 'ABC123',
            diaOperativo: new DateTimeImmutable($dia),
            valor: $valor,
            estado: $estado,
            eventoIngresoId: 10,
            tarifa: new Tarifa(1, 1, 1, 'carro', 1, NombreFranja::Diurna, $valor),
        );
    }

    private function momento(string $momento): DateTimeImmutable
    {
        return new DateTimeImmutable($momento);
    }
}
