<?php

namespace App\Domain\Acceso;

use App\Domain\Cobro\Cobro;

/**
 * Lo que decide el carril de salida y el cobro que lo explica: el pendiente que
 * bloquea la barrera, el pagado que da el pase o el ultimo cobro de la placa.
 */
final class DecisionSalida
{
    public function __construct(
        public readonly MotivoAcceso $motivo,
        public readonly ?Cobro $cobro,
    ) {}
}
