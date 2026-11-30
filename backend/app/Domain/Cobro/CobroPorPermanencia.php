<?php

namespace App\Domain\Cobro;

use App\Domain\Acceso\TipoEvento;
use App\Domain\Contracts\ConsultaEventos;
use App\Domain\Tiempo\DiaOperativo;
use DateTimeImmutable;

/**
 * S-05: si el vehiculo sigue adentro cuando empieza un dia operativo nuevo
 * (06:00), se genera el cobro diurno de ese dia y debe pagarlo antes de salir.
 * Asi un pago no cubre una estadia de varios dias.
 *
 * Los cobros se generan al revisar la salida del vehiculo (o al consultarlo en
 * el carril de salida), no con una tarea programada: el resultado es el mismo
 * y no depende de que un proceso corra a las 06:00. Como hay un solo cobro por
 * placa, sede y dia operativo (RN-04), revisarlo varias veces no lo duplica.
 */
final class CobroPorPermanencia
{
    public function __construct(
        private readonly ConsultaEventos $eventos,
        private readonly GeneradorCobro $generador,
        private readonly DiaOperativo $diaOperativo,
    ) {}

    /**
     * Genera el cobro diurno de cada dia operativo que el vehiculo lleva adentro
     * despues del de su ingreso, si aun no existe.
     *
     * @throws CobroNoCalculable si falta la franja diurna o su tarifa.
     */
    public function aplicar(string $placa, int $sedeId, DateTimeImmutable $momento): void
    {
        $ingreso = $this->eventos->ultimoPasoDe($placa, $sedeId);

        if ($ingreso === null || $ingreso->tipo !== TipoEvento::Ingreso) {
            return; // No esta adentro: no hay permanencia que cobrar.
        }

        $hoy = $this->diaOperativo->fechaDe($momento);
        $dia = $this->diaOperativo->fechaDe($ingreso->fechaHora)->modify('+1 day');

        for (; $dia <= $hoy; $dia = $dia->modify('+1 day')) {
            $this->generador->generarDiurno(
                sedeId: $sedeId,
                tipoVehiculo: $ingreso->tipoVehiculo,
                placa: $placa,
                diaOperativo: $dia,
                eventoIngresoId: (int) $ingreso->id,
            );
        }
    }
}
