<?php

namespace App\Infrastructure\Repositories;

use App\Domain\Configuracion\ParametrosOperacion;
use App\Domain\Contracts\ConfiguracionOperativa;
use App\Domain\Contracts\ConsultaConfiguracion;
use App\Domain\Contracts\GestionConfiguracion;
use App\Models\Configuracion as ConfiguracionModelo;

/**
 * Valores de la tabla configuracion. Si una clave no esta, se usa el valor de
 * config/placasegura.php. La hora de inicio del dia operativo sale siempre de ahi.
 */
final class EloquentConfiguracionOperativa implements ConfiguracionOperativa, ConsultaConfiguracion, GestionConfiguracion
{
    public const UMBRAL_CONFIANZA = 'umbral_confianza';

    public const UMBRAL_ALERTA_CAPACIDAD = 'umbral_alerta_capacidad';

    public function umbralConfianza(): float
    {
        return $this->numero(
            ConfiguracionModelo::whereKey(self::UMBRAL_CONFIANZA)->value('valor'),
            $this->umbralConfianzaPorDefecto(),
        );
    }

    public function parametros(): ParametrosOperacion
    {
        $valores = ConfiguracionModelo::whereKey([self::UMBRAL_CONFIANZA, self::UMBRAL_ALERTA_CAPACIDAD])
            ->pluck('valor', 'clave');

        return new ParametrosOperacion(
            umbralConfianza: $this->numero($valores->get(self::UMBRAL_CONFIANZA), $this->umbralConfianzaPorDefecto()),
            horaInicioDiaOperativo: (string) config('placasegura.hora_inicio_dia_operativo', '06:00'),
            umbralAlertaCapacidad: (int) round($this->numero(
                $valores->get(self::UMBRAL_ALERTA_CAPACIDAD),
                (float) config('placasegura.umbral_alerta_capacidad', 90),
            )),
        );
    }

    public function guardar(float $umbralConfianza, int $umbralAlertaCapacidad): void
    {
        ConfiguracionModelo::upsert([
            ['clave' => self::UMBRAL_CONFIANZA, 'valor' => (string) $umbralConfianza],
            ['clave' => self::UMBRAL_ALERTA_CAPACIDAD, 'valor' => (string) $umbralAlertaCapacidad],
        ], ['clave'], ['valor']);
    }

    private function umbralConfianzaPorDefecto(): float
    {
        return (float) config('placasegura.umbral_confianza', 0.8);
    }

    private function numero(mixed $valor, float $porDefecto): float
    {
        return is_numeric($valor) ? (float) $valor : $porDefecto;
    }
}
