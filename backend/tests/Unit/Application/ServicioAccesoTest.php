<?php

namespace Tests\Unit\Application;

use App\Application\Services\ServicioAcceso;
use App\Domain\Acceso\Ingreso\CadenaValidacionIngreso;
use App\Domain\Acceso\Ingreso\ValidarConfianza;
use App\Domain\Acceso\Ingreso\ValidarCupo;
use App\Domain\Acceso\Ingreso\ValidarPaseVigente;
use App\Domain\Acceso\LecturaPlaca;
use App\Domain\Acceso\MotivoAcceso;
use App\Domain\Acceso\PoliticaConfianza;
use App\Domain\Acceso\PoliticaSalida;
use App\Domain\Acceso\RevisionSalida;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Cobro\CobroPorPermanencia;
use App\Domain\Cobro\GeneradorCobro;
use App\Domain\Contracts\ConfiguracionOperativa;
use App\Domain\Contracts\ConsultaEventos;
use App\Domain\Contracts\ConsultaTarifas;
use App\Domain\Contracts\CupoRepository;
use App\Domain\Contracts\EventoAccesoRepository;
use App\Domain\Contracts\FranjaRepository;
use App\Domain\Tiempo\DiaOperativo;
use App\Domain\Vehiculo\ClasificadorVehiculo;
use App\Domain\Vehiculo\TipoVehiculo;
use App\Domain\Contracts\TipoVehiculoRepository;
use PHPUnit\Framework\TestCase;
use Tests\Dobles\RelojFijo;

class ServicioAccesoTest extends TestCase
{
    public function test_reingresar_con_pase_vigente_reutiliza_el_cobro_y_no_consulta_otra_tarifa(): void
    {
        $cobros = new CobroRepositoryEnMemoria;
        $cobros->agregar(1, EstadoCobro::Pagado, '5000.00', '2026-11-20');
        $cobroPagado = $cobros->cobros[1];

        $carro = new TipoVehiculo(1, 'carro', '[A-Z]{3}[0-9]{3}');
        $tipos = $this->createMock(TipoVehiculoRepository::class);
        $tipos->method('todos')->willReturn([$carro]);

        $configuracion = new class implements ConfiguracionOperativa
        {
            public function umbralConfianza(): float
            {
                return 0.8;
            }
        };
        $cupos = new class implements CupoRepository
        {
            public function totalBloqueando(int $sedeId, int $tipoVehiculoId): ?int
            {
                return 10;
            }

            public function ocupados(int $sedeId, int $tipoVehiculoId): int
            {
                return 0;
            }
        };
        $diaOperativo = new DiaOperativo('06:00');
        $validaciones = new CadenaValidacionIngreso(
            new ValidarConfianza(new PoliticaConfianza($configuracion)),
            new ValidarCupo($cupos),
            new ValidarPaseVigente,
        );

        $consultaTarifas = $this->createMock(ConsultaTarifas::class);
        $consultaTarifas->expects($this->never())->method('aplicable');
        $franjas = $this->createMock(FranjaRepository::class);
        $generador = new GeneradorCobro($franjas, $consultaTarifas, $cobros, $diaOperativo);
        $eventosPermanencia = $this->createMock(ConsultaEventos::class);
        $revisionSalida = new RevisionSalida(
            new CobroPorPermanencia($eventosPermanencia, $generador, $diaOperativo),
            $cobros,
            new PoliticaSalida($diaOperativo),
        );
        $eventos = $this->createMock(EventoAccesoRepository::class);
        $eventos->expects($this->once())
            ->method('registrar')
            ->willReturnCallback(static fn ($evento) => $evento->conId(2));

        $servicio = new ServicioAcceso(
            new ClasificadorVehiculo($tipos),
            $validaciones,
            new PoliticaConfianza($configuracion),
            $revisionSalida,
            $generador,
            $eventos,
            $cobros,
            new TransaccionInmediata,
            new RelojFijo('2026-11-20 19:00:00'),
            $diaOperativo,
        );

        $resultado = $servicio->registrarIngreso(new LecturaPlaca('ABC123', 0.95, 1, 1));

        $this->assertSame(MotivoAcceso::PaseVigente, $resultado->evento->motivo);
        $this->assertTrue($resultado->barreraAbierta());
        $this->assertSame($cobroPagado, $resultado->cobro);
        $this->assertCount(1, $cobros->cobros);
    }
}
