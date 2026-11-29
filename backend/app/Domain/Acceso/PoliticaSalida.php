<?php

namespace App\Domain\Acceso;

use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Tiempo\DiaOperativo;
use DateTimeImmutable;

/**
 * F-05 / RN-06: la barrera de salida abre solo si el cobro esta pagado o no
 * queda nada por pagar. Se revisa el ultimo cobro de la placa en la sede, no
 * solo el del dia, para que un vehiculo que entro de noche no salga sin pagar
 * despues de las 06:00.
 */
final class PoliticaSalida
{
    public function __construct(private readonly DiaOperativo $diaOperativo) {}

    public function decidir(?Cobro $ultimoCobro, DateTimeImmutable $momento): MotivoAcceso
    {
        if ($ultimoCobro === null) {
            return MotivoAcceso::Ok;
        }

        if ($ultimoCobro->estado === EstadoCobro::Pendiente && $ultimoCobro->requierePago()) {
            return MotivoAcceso::CobroPendiente;
        }

        if ($ultimoCobro->estado === EstadoCobro::Pagado && $this->esDelDia($ultimoCobro, $momento)) {
            return MotivoAcceso::PaseVigente;
        }

        return MotivoAcceso::Ok;
    }

    /**
     * Hasta cuando sirve el pago para salir: el fin del dia operativo del cobro.
     * Solo aplica si la decision es PASE_VIGENTE.
     */
    public function paseVigenteHasta(Cobro $cobro): DateTimeImmutable
    {
        return $this->diaOperativo->finDe($cobro->diaOperativo);
    }

    private function esDelDia(Cobro $cobro, DateTimeImmutable $momento): bool
    {
        return $cobro->diaOperativo->format('Y-m-d') === $this->diaOperativo->fechaDe($momento)->format('Y-m-d');
    }
}
