#!/bin/sh
# Levanta PlacaSegura completo con Docker en macOS o Linux:  sh iniciar.sh
# Construye las imágenes, espera a que todo esté listo y abre el navegador. Los datos se conservan.
# Para detenerlo:  docker compose down

cd "$(dirname "$0")" || exit 1

if ! command -v docker >/dev/null 2>&1; then
    echo "[ERROR] No se encontró Docker. Instale Docker Desktop: https://www.docker.com/products/docker-desktop/"
    exit 1
fi
if ! docker info >/dev/null 2>&1; then
    echo "[ERROR] Docker no está corriendo. Abra Docker Desktop y vuelva a ejecutar este script."
    exit 1
fi

# Puerto de la aplicación: el de la variable PUERTO, el del .env o 8080.
if [ -z "$PUERTO" ] && [ -f .env ]; then
    PUERTO=$(grep -E '^PUERTO=' .env | tail -n 1 | cut -d= -f2 | tr -d '\r')
fi
PUERTO=${PUERTO:-8080}

echo "Construyendo y levantando los contenedores. La primera vez tarda varios minutos."
if ! docker compose up -d --build --wait --wait-timeout 300; then
    echo "[ERROR] Algún contenedor no quedó listo. Revise los registros con: docker compose logs backend"
    exit 1
fi

echo
echo "PlacaSegura está listo"
echo "  Aplicación:  http://localhost:$PUERTO"
echo "  Swagger:     http://localhost:$PUERTO/docs"
echo "  Administrador:  admin@placasegura.test     /  Cambiar123!"
echo "  Operador:       operador@placasegura.test  /  Operador123!"
echo "  Para detenerlo: docker compose down (los datos se conservan)"

if command -v open >/dev/null 2>&1; then
    open "http://localhost:$PUERTO"
elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:$PUERTO" >/dev/null 2>&1 || true
fi
