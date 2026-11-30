<?php

namespace App\Application\UseCases;

use App\Domain\Contracts\CobroRepository;
use App\Domain\Contracts\Reloj;
use App\Domain\Tiempo\DiaOperativo;

/**
 * Ciclo de vida del cobro: Pendiente -> Pagado -> Vencido. Cuando termina el
 * dia operativo (06:00), el pase de cada cobro pagado de dias anteriores ya no
 * sirve y el cobro pasa a vencido.
 *
 * Solo vencen los cobros pagados. Un cobro pendiente de un dia anterior sigue
 * pendiente: es una deuda y no deja salir al vehiculo hasta que se pague
 * (RN-06). Uno anulado no cambia.
 *
 * Es idempotente: si se ejecuta varias veces, o tarde (por ejemplo, el servidor
 * estaba apagado a las 06:00), deja el mismo resultado.
 */
final class VencerCobros
{
    public function __construct(
        private readonly CobroRepository $cobros,
        private readonly Reloj $reloj,
        private readonly DiaOperativo $diaOperativo,
    ) {}

    /**
     * @return int Cuantos cobros pasaron a vencido.
     */
    public function ejecutar(): int
    {
        return $this->cobros->vencerPagadosAnterioresA($this->diaOperativo->fechaDe($this->reloj->ahora()));
    }
}
