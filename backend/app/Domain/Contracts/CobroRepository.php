<?php

namespace App\Domain\Contracts;

use App\Domain\Cobro\Anulacion;
use App\Domain\Cobro\Cobro;
use App\Domain\Cobro\EstadoCobro;
use App\Domain\Tarifa\Tarifa;
use DateTimeImmutable;

/**
 * Persistencia que necesitan las operaciones que crean o cambian un cobro.
 *
 * Las consultas para listados estan en ConsultaCobros.
 */
interface CobroRepository
{
    /**
     * Obtiene el cobro bloqueandolo hasta que termine la transaccion en curso,
     * para que no se pueda pagar y anular al mismo tiempo.
     */
    public function obtenerParaActualizar(int $id): ?Cobro;

    public function cambiarEstado(int $id, EstadoCobro $estado): void;

    /**
     * Pasa el cobro a anulado y guarda el registro de auditoria (quien, cuando y por que).
     */
    public function anular(int $id, Anulacion $anulacion): void;

    /**
     * Pasa a vencido cada cobro pagado de un dia operativo anterior al dado:
     * su pase ya termino. Devuelve cuantos cambio.
     */
    public function vencerPagadosAnterioresA(DateTimeImmutable $diaOperativo): int;

    /**
     * Cobro de la placa en la sede para ese dia operativo (RN-04: hay a lo sumo uno).
     */
    public function buscarDelDia(string $placa, int $sedeId, DateTimeImmutable $diaOperativo): ?Cobro;

    /**
     * Cobro mas reciente de la placa en la sede, de cualquier dia operativo.
     */
    public function ultimoDeLaPlaca(string $placa, int $sedeId): ?Cobro;

    /**
     * Cobros pendientes de la placa en la sede, del dia operativo mas reciente
     * al mas antiguo. RN-06: con cualquiera de ellos por pagar no hay salida.
     *
     * @return list<Cobro>
     */
    public function pendientesDeLaPlaca(string $placa, int $sedeId): array;

    /**
     * Crea el cobro pendiente con el valor de la tarifa. Si otra lectura ya
     * creo el cobro de ese dia (restriccion unica placa + sede + dia
     * operativo), devuelve ese en lugar de fallar.
     */
    public function crearSiNoExiste(
        int $sedeId,
        Tarifa $tarifa,
        int $eventoIngresoId,
        string $placa,
        DateTimeImmutable $diaOperativo,
    ): Cobro;
}
