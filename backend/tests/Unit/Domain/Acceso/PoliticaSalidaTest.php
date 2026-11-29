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
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir(null, $this->momento('2026-11-20 10:00')));
    }

    public function test_un_cobro_pendiente_con_valor_no_deja_salir(): void
    {
        $decision = $this->politica->decidir($this->cobro(EstadoCobro::Pendiente), $this->momento('2026-11-20 10:00'));

        $this->assertSame(MotivoAcceso::CobroPendiente, $decision);
        $this->assertFalse($decision->abreBarrera());
    }

    public function test_un_cobro_pendiente_en_cero_no_se_paga(): void
    {
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($this->cobro(EstadoCobro::Pendiente, '0.00'), $this->momento('2026-11-20 10:00')));
    }

    public function test_el_pago_del_dia_es_pase_vigente_hasta_el_fin_del_dia_operativo(): void
    {
        $cobro = $this->cobro(EstadoCobro::Pagado);

        // 05:00 del 21 todavia es el dia operativo del 20.
        $this->assertSame(MotivoAcceso::PaseVigente, $this->politica->decidir($cobro, $this->momento('2026-11-21 05:00')));
        $this->assertSame('2026-11-21 05:59:59', $this->politica->paseVigenteHasta($cobro)->format('Y-m-d H:i:s'));
    }

    public function test_un_pago_de_otro_dia_operativo_ya_no_es_pase(): void
    {
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($this->cobro(EstadoCobro::Pagado), $this->momento('2026-11-21 07:00')));
    }

    public function test_un_cobro_anulado_deja_salir(): void
    {
        $this->assertSame(MotivoAcceso::Ok, $this->politica->decidir($this->cobro(EstadoCobro::Anulado), $this->momento('2026-11-20 10:00')));
    }

    private function cobro(EstadoCobro $estado, string $valor = '5000.00'): Cobro
    {
        return new Cobro(
            id: 1,
            sedeId: 1,
            placa: 'ABC123',
            diaOperativo: new DateTimeImmutable('2026-11-20'),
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
