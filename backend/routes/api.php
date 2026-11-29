<?php

use App\Http\Controllers\Api\AccesoController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\CobroController;
use App\Http\Controllers\Api\ConfiguracionController;
use App\Http\Controllers\Api\CupoController;
use App\Http\Controllers\Api\EventoController;
use App\Http\Controllers\Api\FranjaController;
use App\Http\Controllers\Api\PagoController;
use App\Http\Controllers\Api\TarifaController;
use App\Http\Controllers\Api\TipoVehiculoController;
use App\Http\Controllers\Api\CarrilController;
use App\Http\Controllers\Api\OperadorController;
use App\Http\Controllers\Api\UsuarioController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

Route::middleware('auth.token')->group(function (): void {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

// F-01, F-02, F-05, F-06, F-07 Carril de entrada y salida (operador)
Route::post('/accesos/ingreso', [AccesoController::class, 'ingreso']);
Route::post('/accesos/salida', [AccesoController::class, 'salida']);
Route::get('/accesos/estancia', [AccesoController::class, 'estancia']);
Route::patch('/eventos/{evento}/placa', [EventoController::class, 'validarPlaca'])->whereNumber('evento');
Route::get('/carriles', [CarrilController::class, 'index']);
Route::post('/carriles', [CarrilController::class, 'store'])->middleware('role:administrador');
Route::get('/operadores', [OperadorController::class, 'index']);

// F-07 / F-09 Eventos y cupos (consulta: ambos roles; definir cupos: administrador)
Route::get('/eventos', [EventoController::class, 'index']);
Route::get('/eventos/{evento}', [EventoController::class, 'show'])->whereNumber('evento');
Route::get('/sedes/{sede}/cupos', [CupoController::class, 'show'])->whereNumber('sede');
Route::put('/sedes/{sede}/cupos', [CupoController::class, 'update'])->whereNumber('sede')->middleware('role:administrador');

// F-03 / F-09 Cobros (consulta: ambos roles; anular: administrador)
Route::get('/cobros', [CobroController::class, 'index']);
Route::get('/cobros/{cobro}', [CobroController::class, 'show'])->whereNumber('cobro');
Route::patch('/cobros/{cobro}/anular', [CobroController::class, 'anular'])->whereNumber('cobro')->middleware('role:administrador');

// F-04 Registro de pago en efectivo (operador)
Route::post('/cobros/{cobro}/pagos', [PagoController::class, 'store'])->whereNumber('cobro');

// F-08 Administracion de tarifas y franjas (lectura: ambos roles; escritura: administrador)
Route::get('/tipos-vehiculo', [TipoVehiculoController::class, 'index']);
Route::get('/tarifas', [TarifaController::class, 'index']);
Route::post('/tarifas', [TarifaController::class, 'store'])->middleware('role:administrador');
Route::put('/tarifas/{tarifa}', [TarifaController::class, 'update'])->whereNumber('tarifa')->middleware('role:administrador');
Route::get('/franjas', [FranjaController::class, 'index']);
Route::put('/franjas/{franja}', [FranjaController::class, 'update'])->whereNumber('franja')->middleware('role:administrador');

// Configuracion de operacion (lectura: ambos roles; escritura: administrador)
Route::get('/configuracion', [ConfiguracionController::class, 'show']);
Route::put('/configuracion', [ConfiguracionController::class, 'update'])->middleware('role:administrador');

// F-10 Administracion de usuarios (administrador)
Route::middleware('role:administrador')->group(function (): void {
    Route::get('/usuarios', [UsuarioController::class, 'index']);
    Route::post('/usuarios', [UsuarioController::class, 'store']);
    Route::put('/usuarios/{usuario}', [UsuarioController::class, 'update'])->whereNumber('usuario');
});

Route::prefix('dashboard')->group(function (): void {
    Route::get('/sedes', [DashboardController::class, 'sedes']);
    Route::get('/resumen', [DashboardController::class, 'resumen']);
    Route::get('/actividad', [DashboardController::class, 'actividad']);
    Route::get('/comparativo-sedes', [DashboardController::class, 'comparativo']);
});
});
