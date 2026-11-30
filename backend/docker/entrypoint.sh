#!/bin/sh
# Arranque del backend en Docker: migra la base, carga los datos de demostracion y levanta Apache.
set -e
cd /var/www/html

if [ -z "${APP_KEY:-}" ]; then
    APP_KEY="$(php artisan key:generate --show --no-ansi)"
    export APP_KEY
    echo "[placasegura] APP_KEY no esta definida: se genero una para este arranque."
fi

# Docker Compose espera a que PostgreSQL este sano; igual se reintenta por si tarda en aceptar conexiones.
intentos=0
until php artisan migrate --force --no-interaction; do
    intentos=$((intentos + 1))
    if [ "$intentos" -ge 10 ]; then
        echo "[placasegura] No se pudo migrar la base de datos despues de $intentos intentos." >&2
        exit 1
    fi
    echo "[placasegura] La base de datos aun no responde; nuevo intento en 3 segundos."
    sleep 3
done

# Idempotente: crea solo lo que falta y no pisa lo que el administrador haya cambiado.
if [ "${SEMBRAR_DATOS_DEMO:-true}" = "true" ]; then
    php artisan db:seed --class='Database\Seeders\DatosDemoSeeder' --force --no-interaction
fi

# Si el sistema estaba apagado a las 06:00, se ponen al dia los pases que vencieron mientras tanto.
php artisan cobros:vencer --no-interaction

# Los comandos anteriores corren como root; Apache escribe como www-data.
chown -R www-data:www-data storage bootstrap/cache

exec "$@"
