<?php

namespace App\Application\UseCases;

use App\Domain\Acceso\AccesoRechazado;
use App\Domain\Acceso\Estancia;
use App\Domain\Acceso\RevisionSalida;
use App\Domain\Acceso\TipoEvento;
use App\Domain\Cobro\CobroNoCalculable;
use App\Domain\Contracts\ConsultaEventos;
use App\Domain\Contracts\GestorTransacciones;
use App\Domain\Contracts\Reloj;

/**
 * F-05: antes de procesar la salida, el operador consulta el vehiculo por su
 * placa: cuando entro, cuanto lleva, su cobro y si la barrera abriria. No
 * registra eventos; la salida real la registra ServicioAcceso. Si el vehiculo
 * lleva adentro desde un dia operativo anterior, genera el cobro del dia en
 * curso (S-05), igual que lo haria la salida.
 */
final class ConsultarEstancia
{
    public function __construct(
        private readonly ConsultaEventos $eventos,
        private readonly RevisionSalida $revisionSalida,
        private readonly GestorTransacciones $transacciones,
        private readonly Reloj $reloj,
    ) {}

    /**
     * @throws AccesoRechazado Si la placa no tiene un ingreso activo en la sede.
     * @throws CobroNoCalculable Si falta la tarifa diurna para el cobro de un dia nuevo.
     */
    public function ejecutar(string $placa, int $sedeId): Estancia
    {
        return $this->transacciones->ejecutar(function () use ($placa, $sedeId) {
            $ultimoPaso = $this->eventos->ultimoPasoDe($placa, $sedeId);

            if ($ultimoPaso === null || $ultimoPaso->tipo !== TipoEvento::Ingreso) {
                throw AccesoRechazado::sinIngresoActivo($placa);
            }

            $ahora = $this->reloj->ahora();
            $decision = $this->revisionSalida->revisar($placa, $sedeId, $ahora);

            return new Estancia(
                ingreso: $ultimoPaso,
                cobro: $decision->cobro,
                salida: $decision->motivo,
                paseVigenteHasta: $this->revisionSalida->paseVigenteHasta($decision),
                consultadaEn: $ahora,
            );
        });
    }
}
