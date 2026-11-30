<?php

namespace Tests\Unit\Domain\Cobro;

use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\CobroNoCalculable;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Cobro\GeneradorCobro;
use App\Domain\Contracts\ConsultaTarifas;
use App\Domain\Contracts\FranjaRepository;
use App\Domain\Tarifa\Franja;
use App\Domain\Tarifa\NombreFranja;
use App\Domain\Tarifa\Tarifa;
use App\Domain\Tiempo\DiaOperativo;
use App\Domain\Vehiculo\TipoVehiculo;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;
use Tests\Unit\Application\CobroRepositoryEnMemoria;

class GeneradorCobroTest extends TestCase
{
    private CobroRepositoryEnMemoria $cobros;

    protected function setUp(): void
    {
        $this->cobros = new CobroRepositoryEnMemoria;
    }

    public function test_usa_la_tarifa_de_la_franja_en_que_ingresa_el_vehiculo(): void
    {
        $diurna = new Tarifa(1, 1, 1, 'carro', 1, NombreFranja::Diurna, '5000.00');
        $nocturna = new Tarifa(2, 1, 1, 'carro', 2, NombreFranja::Nocturna, '3000.00');
        $generador = $this->generador([$diurna, $nocturna]);

        $cobroDiurno = $generador->generar(1, $this->carro(), 'ABC123', $this->momento('2026-11-20 17:59:00'), 10);
        $cobroNocturno = $generador->generar(1, $this->carro(), 'XYZ789', $this->momento('2026-11-20 18:00:00'), 11);

        $this->assertSame('5000.00', $cobroDiurno->valor);
        $this->assertSame(NombreFranja::Diurna, $cobroDiurno->tarifa->franja);
        $this->assertSame('3000.00', $cobroNocturno->valor);
        $this->assertSame(NombreFranja::Nocturna, $cobroNocturno->tarifa->franja);
    }

    public function test_el_cobro_conserva_la_tarifa_del_primer_ingreso_y_el_reingreso_no_crea_otro(): void
    {
        $diurna = new Tarifa(1, 1, 1, 'carro', 1, NombreFranja::Diurna, '5000.00');
        $nocturna = new Tarifa(2, 1, 1, 'carro', 2, NombreFranja::Nocturna, '3000.00');
        $generador = $this->generador([$diurna, $nocturna]);

        $primero = $generador->generar(1, $this->carro(), 'ABC123', $this->momento('2026-11-20 17:00:00'), 10);
        $this->cobros->cambiarEstado($primero->id, EstadoCobro::Pagado);
        $primero = $this->cobros->cobros[$primero->id];
        $reingreso = $generador->generar(1, $this->carro(), 'ABC123', $this->momento('2026-11-20 19:00:00'), 12);

        $this->assertSame($primero, $reingreso);
        $this->assertSame('5000.00', $reingreso->valor);
        $this->assertSame(EstadoCobro::Pagado, $reingreso->estado);
        $this->assertSame(10, $reingreso->eventoIngresoId);
        $this->assertCount(1, $this->cobros->cobros);
    }

    public function test_rechaza_generar_un_cobro_si_no_hay_tarifa_para_la_franja(): void
    {
        $this->expectException(CobroNoCalculable::class);

        $this->generador([])->generar(
            1,
            $this->carro(),
            'ABC123',
            $this->momento('2026-11-20 10:00:00'),
            10,
        );
    }

    public function test_la_moto_con_tarifa_cero_no_requiere_pago(): void
    {
        $tarifaMoto = new Tarifa(3, 1, 2, 'moto', 1, NombreFranja::Diurna, '0.00');
        $cobro = $this->generador([$tarifaMoto])->generar(
            1,
            new TipoVehiculo(2, 'moto', '[A-Z]{3}[0-9]{2}[A-Z]'),
            'ABC12D',
            $this->momento('2026-11-20 10:00:00'),
            20,
        );

        $this->assertSame('0.00', $cobro->valor);
        $this->assertSame(EstadoCobro::Pendiente, $cobro->estado);
        $this->assertFalse($cobro->requierePago());
    }

    /** @param list<Tarifa> $tarifas */
    private function generador(array $tarifas): GeneradorCobro
    {
        $franjas = $this->createMock(FranjaRepository::class);
        $franjas->method('todas')->willReturn([
            new Franja(1, NombreFranja::Diurna, '06:00', '18:00'),
            new Franja(2, NombreFranja::Nocturna, '18:00', '06:00'),
        ]);

        $consultaTarifas = $this->createMock(ConsultaTarifas::class);
        $consultaTarifas->method('aplicable')->willReturnCallback(
            static fn (int $sedeId, int $tipoVehiculoId, int $franjaId): ?Tarifa => current(array_filter(
                $tarifas,
                static fn (Tarifa $tarifa): bool => $tarifa->sedeId === $sedeId
                    && $tarifa->tipoVehiculoId === $tipoVehiculoId
                    && $tarifa->franjaId === $franjaId,
            )) ?: null,
        );

        return new GeneradorCobro($franjas, $consultaTarifas, $this->cobros, new DiaOperativo('06:00'));
    }

    private function carro(): TipoVehiculo
    {
        return new TipoVehiculo(1, 'carro', '[A-Z]{3}[0-9]{3}');
    }

    private function momento(string $momento): DateTimeImmutable
    {
        return new DateTimeImmutable($momento);
    }
}
