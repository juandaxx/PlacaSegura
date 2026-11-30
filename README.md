# PlacaSegura

MVP de un parqueadero con reconocimiento de placas (LPR): registra ingresos y salidas por placa,
clasifica moto o carro, genera el cobro del día operativo, recibe el pago en efectivo y decide si la
barrera abre. Backend en Laravel 12 (PHP 8.4) con PostgreSQL 18 y frontend en Angular 22.

## Ejecutar con Docker (recomendado)

Requisito: [Docker Desktop](https://www.docker.com/products/docker-desktop/) con Docker Compose.

```bash
docker compose up --build
```

La primera vez tarda unos minutos (instala dependencias y compila Angular). Cuando los tres
contenedores estén sanos:

| Qué | Dirección |
|---|---|
| Aplicación | http://localhost:8080 |
| Documentación del API (Swagger) | http://localhost:8080/docs |
| API | http://localhost:8080/api |
| PostgreSQL (pgAdmin) | `localhost:5433`, base `placasegura`, usuario y contraseña `placasegura` |

### Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@placasegura.test` | `Cambiar123!` |
| Operador | `operador@placasegura.test` | `Operador123!` |

Al arrancar, el backend migra la base de datos y carga los datos de demostración si no existen: dos
sedes con un carril de entrada y uno de salida, los tipos de vehículo Carro (`ABC123`) y Moto
(`ABC12D`), las franjas diurna (06:00 a 18:00) y nocturna, tarifas (carro $5.000 de día y $3.000 de
noche; moto $0), cupos y la configuración. No sobrescribe lo que el administrador cambie.

### Contenedores

| Servicio | Imagen | Función |
|---|---|---|
| `frontend` | Nginx | Sirve Angular y reenvía `/api`, `/docs` y `/openapi.yaml` al backend (mismo origen, sin CORS). |
| `backend` | PHP 8.4 + Apache | Laravel. No se publica fuera de la red de Docker. |
| `db` | PostgreSQL 18 | Datos en el volumen `datos_postgres`, que se conserva entre reinicios. |

### Variables

Todas tienen un valor por defecto. Para cambiarlas (puerto, contraseñas, usuarios de prueba),
copie `.env.example` como `.env` en la raíz y edítelo. El `.env` no se sube al repositorio.

### Comandos útiles

```bash
docker compose up -d --build         # en segundo plano
docker compose logs -f backend       # ver los registros del backend
docker compose ps                    # estado de los contenedores
docker compose down                  # detener (conserva los datos)
docker compose down -v               # detener y BORRAR la base de datos
```

## Ejecutar sin Docker

Requisitos: PHP 8.4 con `pdo_pgsql`, Composer, PostgreSQL y Node.js 24.

**Backend** (http://localhost:8000):

```bash
cd backend
cp .env.example .env              # ajuste DB_USERNAME y DB_PASSWORD
composer install
php artisan key:generate
php artisan migrate --seed        # crea las tablas y los datos de demostración
php artisan serve
```

**Frontend** (http://localhost:4200):

```bash
cd frontend
npm install
npx ng serve
```

## Pruebas automatizadas

```bash
cd backend && php artisan test               # PHPUnit, sobre SQLite en memoria
cd frontend && npx ng test --watch=false     # Vitest
```
