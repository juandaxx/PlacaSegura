<?php

namespace App\Http\Resources;

use App\Domain\Usuario\Usuario;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representacion JSON de un usuario. Nunca incluye la contraseña.
 *
 * @property-read Usuario $resource
 */
class UsuarioResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'nombre' => $this->resource->nombre,
            'email' => $this->resource->email,
            'rol' => $this->resource->rol->value,
            'activo' => $this->resource->activo,
        ];
    }
}
