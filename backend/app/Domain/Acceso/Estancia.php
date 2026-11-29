<?php

namespace App\Domain\Acceso;

use App\Domain\Cobro\Cobro;
use DateTimeImmutable;

/**
 * Vehiculo que esta dentro de una sede, con lo que el carril de salida
 * decidiria si saliera en este momento.
 */
final class Estancia
{
    public function __construct(
        public readonly EventoAcceso $ingreso,
        /** Ultimo cobro de la placa en la sede: el mismo que revisa la salida. */
        public readonly ?Cobro $cobro,
        /** Decision que tomaria el carril de salida ahora (sin revisar la confianza de la lectura). */
        public readonly MotivoAcceso $salida,
        /** Fin del pase si la decision es PASE_VIGENTE; null en otro caso. */
        public readonly ?DateTimeImmutable $paseVigenteHasta,
        public readonly DateTimeImmutable $consultadaEn,
    ) {}

    public function minutosDentro(): int
    {
        $segundos = $this->consultadaEn->getTimestamp() - $this->ingreso->fechaHora->getTimestamp();

        return max(0, intdiv($segundos, 60));
    }
}
