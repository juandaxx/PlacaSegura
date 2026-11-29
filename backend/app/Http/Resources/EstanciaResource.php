<?php

namespace App\Http\Resources;

use App\Domain\Acceso\Estancia;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Vehiculo dentro de la sede y la decision de salida, sin envoltura "data",
 * igual que la respuesta del carril.
 *
 * @property-read Estancia $resource
 */
class EstanciaResource extends JsonResource
{
    /**
     * @var string|null
     */
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $ingreso = $this->resource->ingreso;
        $cobro = $this->resource->cobro;
        $salida = $this->resource->salida;

        return [
            'placa' => $ingreso->placa,
            'sede_id' => $ingreso->sedeId,
            'tipo_vehiculo' => $ingreso->tipoVehiculo->nombre,
            'ingreso' => [
                'evento_id' => $ingreso->id,
                'carril_id' => $ingreso->carrilId,
                'fecha_hora' => $ingreso->fechaHora->format(DATE_ATOM),
                'lectura_manual' => $ingreso->lecturaManual,
            ],
            'minutos_dentro' => $this->resource->minutosDentro(),
            'cobro' => $cobro === null ? null : [
                'id' => $cobro->id,
                'valor' => Dinero::aNumero($cobro->valor),
                'estado' => $cobro->estado->value,
                'franja' => $cobro->tarifa->franja->value,
                'dia_operativo' => $cobro->diaOperativo->format('Y-m-d'),
                'pase_vigente_hasta' => $this->resource->paseVigenteHasta?->format(DATE_ATOM),
            ],
            'salida' => [
                'barrera' => $salida->abreBarrera() ? 'abierta' : 'cerrada',
                'motivo' => $salida->value,
            ],
        ];
    }
}
