# PlacaSegura

MVP de un parqueadero con reconocimiento de placas (LPR): registra ingresos y salidas por placa,
clasifica moto o carro, genera el cobro del día operativo, recibe el pago en efectivo y decide si la
barrera abre. Backend en Laravel 12 (PHP 8.4) con PostgreSQL 18 y frontend en Angular 22.

## Ejecutar con Docker (recomendado)

Requisito: [Docker Desktop](https://www.docker.com/products/docker-desktop/) con Docker Compose.

**Con doble clic:**

| Sistema | Iniciar | Detener (conserva los datos) |
|---|---|---|
| Windows | `PlacaSegura.exe` (o `iniciar.bat`) | Tecla **D** al final de `PlacaSegura.exe`, `PlacaSegura.exe detener` o `detener.bat` |
| macOS / Linux | `sh iniciar.sh` | `docker compose down` |

Revisa que Docker esté corriendo (en Windows abre Docker Desktop si está cerrado), construye y
levanta los contenedores, espera a que estén listos, muestra las direcciones y los usuarios de
prueba y abre la aplicación en el navegador. `PlacaSegura.exe` debe quedar en la carpeta del
proyecto, junto a `docker-compose.yml`.

El código de `PlacaSegura.exe` está en `launcher/PlacaSegura.cs`. Para recompilarlo, ejecute
`launcher/compilar.bat`: usa el compilador de C# que trae Windows (.NET Framework 4), sin instalar
nada. Si Windows muestra "Windows protegió su PC" (pasa con ejecutables descargados de internet sin
firma digital), elija **Más información → Ejecutar de todas formas**, o use `iniciar.bat`.

**Con un comando**, en cualquier sistema:

```bash
docker compose up --build
```

La primera vez tarda unos minutos (instala dependencias y compila Angular). Cuando los cuatro
contenedores estén listos:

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
| `scheduler` | La misma del backend | Programador de tareas de Laravel: a las 06:00 pasa a vencido los cobros pagados del día anterior (`cobros:vencer`). |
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
