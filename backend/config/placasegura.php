<?php

return [
    // Hora fija de inicio del dia operativo (HH:MM). No se cambia desde la API.
    'hora_inicio_dia_operativo' => env('PLACA_SEGURA_HORA_INICIO_DIA_OPERATIVO', '06:00'),
    // Valores por defecto si la tabla configuracion no los tiene; el administrador los cambia en PUT /api/configuracion.
    // Confianza minima del LPR en escala 0 a 1 (0.8 = 80 %), la misma de las lecturas.
    'umbral_confianza' => (float) env('PLACA_SEGURA_UMBRAL_CONFIANZA', 0.8),
    // Porcentaje entero de ocupacion (50 a 100) desde el que el dashboard alerta.
    'umbral_alerta_capacidad' => (int) env('PLACA_SEGURA_UMBRAL_ALERTA_CAPACIDAD', 90),
    // Proxies cuyo X-Forwarded-For se acepta ("*" = todos, o IPs separadas por comas). Vacio = ninguno.
    // En Docker el backend solo es accesible por Nginx, asi que ahi vale "*".
    'proxies_confiables' => env('TRUSTED_PROXIES'),
];
