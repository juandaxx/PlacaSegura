<?php

namespace Tests\Unit\Application;

use App\Application\UseCases\VencerCobros;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Tiempo\DiaOperativo;
use PHPUnit\Framework\TestCase;
use Tests\Dobles\RelojFijo;

class VencerCobrosTest extends TestCase
{
    private CobroRepositoryEnMemoria $repositorio;

    private RelojFijo $reloj;

    private VencerCobros $vencerCobros;

    protected function setUp(): void
    {
        parent::setUp();

        $this->repositorio = new CobroRepositoryEnMemoria;
        $this->reloj = new RelojFijo('2026-11-21 06:00:00');
        $this->vencerCobros = new VencerCobros($this->repositorio, $this->reloj, new DiaOperativo('06:00'));

        $this->repositorio->agregar(1, EstadoCobro::Pagado, diaOperativo: '2026-11-20');
        $this->repositorio->agregar(2, EstadoCobro::Pagado, diaOperativo: '2026-11-21');
        $this->repositorio->agregar(3, EstadoCobro::Pendiente, diaOperativo: '2026-11-19');
        $this->repositorio->agregar(4, EstadoCobro::Anulado, diaOperativo: '2026-11-19');
    }

    public function test_a_las_seis_vence_el_pase_de_los_cobros_pagados_de_dias_anteriores(): void
    {
        $this->assertSame(1, $this->vencerCobros->ejecutar());

        $this->assertSame(EstadoCobro::Vencido, $this->repositorio->cobros[1]->estado);
        // El pagado del dia en curso sigue dando pase.
        $this->assertSame(EstadoCobro::Pagado, $this->repositorio->cobros[2]->estado);
        // Un pendiente de un dia anterior es deuda: no vence (RN-06).
        $this->assertSame(EstadoCobro::Pendiente, $this->repositorio->cobros[3]->estado);
        $this->assertSame(EstadoCobro::Anulado, $this->repositorio->cobros[4]->estado);
    }

    public function test_antes_de_las_seis_el_pase_del_dia_anterior_sigue_vigente(): void
    {
        $this->reloj->fijar('2026-11-21 05:59:00');

        $this->assertSame(0, $this->vencerCobros->ejecutar());
        $this->assertSame(EstadoCobro::Pagado, $this->repositorio->cobros[1]->estado);
    }

    public function test_ejecutarlo_otra_vez_o_tarde_deja_el_mismo_resultado(): void
    {
        $this->reloj->fijar('2026-11-23 15:00:00');

        $this->assertSame(2, $this->vencerCobros->ejecutar());
        $this->assertSame(0, $this->vencerCobros->ejecutar());
        $this->assertSame(EstadoCobro::Vencido, $this->repositorio->cobros[2]->estado);
    }
}
