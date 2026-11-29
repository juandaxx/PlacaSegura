<?php

namespace App\Domain\Configuracion;

/**
 * Valores de operacion que usan el carril y el dashboard.
 */
final class ParametrosOperacion
{
    public function __construct(
        /** Confianza minima del LPR, de 0 a 1, para aceptar una lectura sin validacion manual (F-06). */
        public readonly float $umbralConfianza,
        /** Hora (HH:MM) en que empieza el dia operativo. Es fija: solo se cambia en el .env. */
        public readonly string $horaInicioDiaOperativo,
        /** Porcentaje entero de ocupacion (50 a 100) desde el que el dashboard muestra la alerta. */
        public readonly int $umbralAlertaCapacidad,
    ) {}
}
