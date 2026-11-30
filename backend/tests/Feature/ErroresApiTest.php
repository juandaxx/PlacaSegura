<?php

namespace Tests\Feature;

use App\Exceptions\ErroresApi;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\Concerns\IniciaSesion;
use Tests\TestCase;

/**
 * La API responde sus errores en JSON y en espanol, no con los mensajes
 * predeterminados del framework.
 */
class ErroresApiTest extends TestCase
{
    use IniciaSesion;
    use RefreshDatabase;

    public function test_las_validaciones_responden_en_espanol(): void
    {
        $this->postJson('/api/auth/login', [])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'El campo correo es obligatorio. (y 1 error más)')
            ->assertJsonPath('errors.email.0', 'El campo correo es obligatorio.')
            ->assertJsonPath('errors.password.0', 'El campo contraseña es obligatorio.');

        $this->iniciarSesionComo('operador');
        $this->getJson('/api/carriles?sede_id=abc')
            ->assertUnprocessable()
            ->assertJsonPath('errors.sede_id.0', 'El campo sede debe ser un número entero.');
    }

    public function test_responde_json_aunque_el_cliente_no_envie_accept(): void
    {
        $this->post('/api/auth/login', [])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'El campo correo es obligatorio.');

        $this->get('/api/ruta-que-no-existe')
            ->assertNotFound()
            ->assertExactJson(['message' => ErroresApi::MENSAJES[404]]);
    }

    public function test_metodo_no_permitido_responde_405_en_espanol(): void
    {
        $this->deleteJson('/api/auth/login')
            ->assertStatus(405)
            ->assertExactJson(['message' => 'El método HTTP no está permitido en esta ruta.']);
    }

    public function test_sin_token_responde_401_en_espanol(): void
    {
        $this->getJson('/api/cobros')
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'No autenticado.']);
    }

    public function test_conserva_el_mensaje_propio_de_un_404(): void
    {
        $this->iniciarSesionComo('operador');

        $this->getJson('/api/sedes/999/cupos')
            ->assertNotFound()
            ->assertExactJson(['message' => 'La sede 999 no existe.']);
    }

    public function test_demasiados_intentos_de_login_responde_429_en_espanol(): void
    {
        for ($intento = 1; $intento <= 5; $intento++) {
            $this->postJson('/api/auth/login', ['email' => 'nadie@placasegura.test', 'password' => 'incorrecta'])
                ->assertUnauthorized();
        }

        $this->postJson('/api/auth/login', ['email' => 'nadie@placasegura.test', 'password' => 'incorrecta'])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertExactJson(['message' => 'Demasiados intentos. Espera un minuto e intenta de nuevo.']);
    }

    public function test_un_error_inesperado_no_muestra_detalles_internos(): void
    {
        config(['app.debug' => false, 'logging.default' => 'null']);
        Route::get('/api/prueba-error-inesperado', fn () => throw new RuntimeException('detalle interno de la base'));

        $this->getJson('/api/prueba-error-inesperado')
            ->assertStatus(500)
            ->assertExactJson(['message' => 'Ocurrió un error inesperado en el servidor. Intenta de nuevo.']);
    }
}
