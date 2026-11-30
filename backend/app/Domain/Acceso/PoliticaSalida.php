<?php

namespace App\Domain\Acceso;

use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Tiempo\DiaOperativo;
use DateTimeImmutable;

/**
 * F-05 / RN-06: la barrera de salida abre solo si no queda nada por pagar.
 * Se revisan todos los cobros pendientes de la placa en la sede, no solo el del
 * dia: un vehiculo que entro de noche no sale sin pagar despues de las 06:00, y
 * pagar el cobro del dia nuevo (S-05) no borra una deuda anterior.
 */
final class PoliticaSalida
{
    public function __construct(private readonly DiaOperativo $diaOperativo) {}

    /**
     * @param  list<Cobro>  $pendientes  Cobros pendientes de la placa, del mas reciente al mas antiguo.
     */
    public function decidir(?Cobro $ultimoCobro, array $pendientes, DateTimeImmutable $momento): DecisionSalida
    {
        foreach ($pendientes as $cobro) {
            // Un cobro en $0 (moto, RN-01) no se paga y no bloquea la salida.
            if ($cobro->estado === EstadoCobro::Pendiente && $cobro->requierePago()) {
                return new DecisionSalida(MotivoAcceso::CobroPendiente, $cobro);
            }
        }

        if ($ultimoCobro?->estado === EstadoCobro::Pagado && $this->esDelDia($ultimoCobro, $momento)) {
            return new DecisionSalida(MotivoAcceso::PaseVigente, $ultimoCobro);
        }

        return new DecisionSalida(MotivoAcceso::Ok, $ultimoCobro);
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
