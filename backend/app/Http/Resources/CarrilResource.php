<?php

namespace App\Http\Resources;

use App\Domain\Carril\Carril;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Carril de una sede, sin envoltura "data": el mismo formato de cada elemento
 * de GET /api/carriles.
 *
 * @property-read Carril $resource
 */
class CarrilResource extends JsonResource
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
        return [
            'id' => $this->resource->id,
            'sede_id' => $this->resource->sedeId,
            'nombre' => $this->resource->nombre,
            'tipo' => $this->resource->tipo->value,
        ];
    }
}
