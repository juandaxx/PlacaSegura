<?php

namespace App\Application\UseCases;

use App\Domain\Cobro\Anulacion;
use App\Domain\Cobro\AnulacionRechazada;
use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Contracts\CobroRepository;
use App\Domain\Contracts\GestorTransacciones;
use App\Domain\Contracts\Reloj;

/**
 * El administrador anula un cobro que sigue pendiente, con un motivo
 * obligatorio. Queda el registro de quien lo anulo, cuando y por que
 * (documento de contexto, 7.5).
 *
 * Es idempotente: anular un cobro ya anulado lo devuelve sin cambios y
 * conserva el motivo original, para que un doble clic no se muestre como error.
 */
final class AnularCobro
{
    public function __construct(
        private readonly CobroRepository $cobros,
        private readonly GestorTransacciones $transacciones,
        private readonly Reloj $reloj,
    ) {}

    /**
     * @throws AnulacionRechazada
     */
    public function ejecutar(int $cobroId, int $usuarioId, string $motivo): Cobro
    {
        $motivo = trim($motivo);
        $largo = mb_strlen($motivo);

        if ($largo < Anulacion::LARGO_MINIMO_MOTIVO || $largo > Anulacion::LARGO_MAXIMO_MOTIVO) {
            throw AnulacionRechazada::sinMotivo();
        }

        return $this->transacciones->ejecutar(function () use ($cobroId, $usuarioId, $motivo) {
            $cobro = $this->cobros->obtenerParaActualizar($cobroId)
                ?? throw AnulacionRechazada::cobroNoEncontrado($cobroId);

            if ($cobro->estado === EstadoCobro::Anulado) {
                return $cobro;
            }

            if ($cobro->estado !== EstadoCobro::Pendiente) {
                throw AnulacionRechazada::cobroNoPendiente($cobro);
            }

            $this->cobros->anular($cobro->id, new Anulacion($usuarioId, $motivo, $this->reloj->ahora()));

            // Se relee para devolver la anulacion con el nombre de quien la hizo.
            return $this->cobros->obtenerParaActualizar($cobro->id);
        });
    }
}
