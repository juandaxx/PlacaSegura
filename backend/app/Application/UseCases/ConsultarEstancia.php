<?php

namespace App\Application\UseCases;

use App\Domain\Acceso\AccesoRechazado;
use App\Domain\Acceso\Estancia;
use App\Domain\Acceso\MotivoAcceso;
use App\Domain\Acceso\PoliticaSalida;
use App\Domain\Acceso\TipoEvento;
use App\Domain\Contracts\CobroRepository;
use App\Domain\Contracts\ConsultaEventos;
use App\Domain\Contracts\Reloj;

/**
 * F-05: antes de procesar la salida, el operador consulta el vehiculo por su
 * placa: cuando entro, cuanto lleva, su cobro y si la barrera abriria. No
 * registra nada; la salida real la registra ServicioAcceso.
 */
final class ConsultarEstancia
{
    public function __construct(
        private readonly ConsultaEventos $eventos,
        private readonly CobroRepository $cobros,
        private readonly PoliticaSalida $politicaSalida,
        private readonly Reloj $reloj,
    ) {}

    /**
     * @throws AccesoRechazado Si la placa no tiene un ingreso activo en la sede.
     */
    public function ejecutar(string $placa, int $sedeId): Estancia
    {
        $ultimoPaso = $this->eventos->ultimoPasoDe($placa, $sedeId);

        if ($ultimoPaso === null || $ultimoPaso->tipo !== TipoEvento::Ingreso) {
            throw AccesoRechazado::sinIngresoActivo($placa);
        }

        $ahora = $this->reloj->ahora();
        $cobro = $this->cobros->ultimoDeLaPlaca($placa, $sedeId);
        $salida = $this->politicaSalida->decidir($cobro, $ahora);

        return new Estancia(
            ingreso: $ultimoPaso,
            cobro: $cobro,
            salida: $salida,
            paseVigenteHasta: $salida === MotivoAcceso::PaseVigente ? $this->politicaSalida->paseVigenteHasta($cobro) : null,
            consultadaEn: $ahora,
        );
    }
}
