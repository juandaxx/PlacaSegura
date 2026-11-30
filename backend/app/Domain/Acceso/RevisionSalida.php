<?php

namespace App\Domain\Acceso;

use App\Domain\Cobro\CobroNoCalculable;
use App\Domain\Cobro\CobroPorPermanencia;
use App\Domain\Contracts\CobroRepository;
use DateTimeImmutable;

/**
 * Revision del carril de salida para una placa: primero se generan los cobros
 * de los dias que el vehiculo lleva adentro (S-05) y luego se decide con todos
 * sus cobros (RN-06). La usan el registro de la salida y la consulta previa del
 * operador, para que las dos decidan exactamente igual.
 */
final class RevisionSalida
{
    public function __construct(
        private readonly CobroPorPermanencia $cobroPorPermanencia,
        private readonly CobroRepository $cobros,
        private readonly PoliticaSalida $politica,
    ) {}

    /**
     * @throws CobroNoCalculable si falta la tarifa diurna para el cobro de un dia nuevo.
     */
    public function revisar(string $placa, int $sedeId, DateTimeImmutable $momento): DecisionSalida
    {
        $this->cobroPorPermanencia->aplicar($placa, $sedeId, $momento);

        return $this->politica->decidir(
            $this->cobros->ultimoDeLaPlaca($placa, $sedeId),
            $this->cobros->pendientesDeLaPlaca($placa, $sedeId),
            $momento,
        );
    }

    /**
     * Fin del pase cuando la decision es PASE_VIGENTE; null en otro caso.
     */
    public function paseVigenteHasta(DecisionSalida $decision): ?DateTimeImmutable
    {
        return $decision->motivo === MotivoAcceso::PaseVigente && $decision->cobro !== null
            ? $this->politica->paseVigenteHasta($decision->cobro)
            : null;
    }
}
