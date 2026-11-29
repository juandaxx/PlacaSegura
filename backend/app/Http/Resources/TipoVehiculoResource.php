<?php

namespace App\Http\Resources;

use App\Domain\Vehiculo\TipoVehiculo;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Tipo de vehiculo del catalogo. El nombre es el que se envia en tarifas y cupos.
 *
 * @property-read TipoVehiculo $resource
 */
class TipoVehiculoResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'nombre' => $this->resource->nombre,
            'patron_placa' => $this->resource->patronPlaca,
        ];
    }
}
