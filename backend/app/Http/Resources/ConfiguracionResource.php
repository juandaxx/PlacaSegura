<?php

namespace App\Http\Resources;

use App\Domain\Configuracion\ParametrosOperacion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Valores de operacion, sin envoltura "data": es un unico documento.
 *
 * @property-read ParametrosOperacion $resource
 */
class ConfiguracionResource extends JsonResource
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
            'umbral_confianza' => $this->resource->umbralConfianza,
            'hora_inicio_dia_operativo' => $this->resource->horaInicioDiaOperativo,
            'umbral_alerta_capacidad' => $this->resource->umbralAlertaCapacidad,
        ];
    }
}
