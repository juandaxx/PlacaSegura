<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\IniciaSesion;
use Tests\TestCase;

class UsuarioEndpointTest extends TestCase
{
    use IniciaSesion;
    use RefreshDatabase;

    private int $administradorId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->administradorId = $this->iniciarSesionComo('administrador');
    }

    public function test_lista_los_usuarios_paginados_sin_contrasena(): void
    {
        $this->crearUsuario(['email' => 'ana@placasegura.test'])->assertCreated();
        $this->crearUsuario(['email' => 'beto@placasegura.test'])->assertCreated();

        $this->getJson('/api/usuarios?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonMissingPath('data.0.password');
    }

    public function test_crea_un_usuario_que_puede_iniciar_sesion(): void
    {
        $this->crearUsuario(['email' => '  Operador2@PlacaSegura.test '])
            ->assertCreated()
            ->assertJsonPath('data.email', 'operador2@placasegura.test')
            ->assertJsonPath('data.rol', 'operador')
            ->assertJsonPath('data.activo', true)
            ->assertJsonMissingPath('data.password');

        $guardada = DB::table('usuarios')->where('email', 'operador2@placasegura.test')->value('password');
        $this->assertTrue(Hash::check('Clave1234', $guardada));

        $this->tokenDe('operador2@placasegura.test', 'Clave1234');
    }

    public function test_valida_los_datos_del_usuario_nuevo(): void
    {
        $this->postJson('/api/usuarios', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nombre', 'email', 'password', 'rol']);

        $this->crearUsuario(['email' => 'repetido@placasegura.test'])->assertCreated();
        $this->crearUsuario(['email' => 'repetido@placasegura.test'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->crearUsuario(['password' => 'corta', 'rol' => 'supervisor'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password', 'rol']);
    }

    public function test_modifica_solo_los_campos_enviados(): void
    {
        $id = $this->crearUsuario(['email' => 'ana@placasegura.test'])->json('data.id');

        $this->putJson("/api/usuarios/{$id}", ['nombre' => 'Ana Supervisora', 'rol' => 'administrador', 'password' => 'NuevaClave99'])
            ->assertOk()
            ->assertJsonPath('data.nombre', 'Ana Supervisora')
            ->assertJsonPath('data.rol', 'administrador')
            ->assertJsonPath('data.email', 'ana@placasegura.test')
            ->assertJsonPath('data.activo', true);

        $this->tokenDe('ana@placasegura.test', 'NuevaClave99');
    }

    public function test_al_desactivar_un_usuario_se_cierran_sus_sesiones(): void
    {
        $id = $this->crearUsuario(['email' => 'ana@placasegura.test'])->json('data.id');
        $tokenDeAna = $this->tokenDe('ana@placasegura.test', 'Clave1234');

        $this->putJson("/api/usuarios/{$id}", ['activo' => false])
            ->assertOk()
            ->assertJsonPath('data.activo', false);

        $this->assertDatabaseMissing('tokens_acceso', ['usuario_id' => $id]);
        $this->withToken($tokenDeAna)->getJson('/api/auth/me')->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => 'ana@placasegura.test', 'password' => 'Clave1234'])->assertUnauthorized();
    }

    public function test_un_administrador_no_puede_quitarse_su_propia_administracion(): void
    {
        $this->putJson("/api/usuarios/{$this->administradorId}", ['activo' => false])->assertConflict();
        $this->putJson("/api/usuarios/{$this->administradorId}", ['rol' => 'operador'])->assertConflict();

        $this->assertDatabaseHas('usuarios', ['id' => $this->administradorId, 'rol' => 'administrador', 'activo' => true]);
    }

    public function test_puede_desactivar_a_otro_administrador(): void
    {
        $id = $this->crearUsuario(['email' => 'otro.admin@placasegura.test', 'rol' => 'administrador'])->json('data.id');

        $this->putJson("/api/usuarios/{$id}", ['activo' => false])->assertOk()->assertJsonPath('data.activo', false);
    }

    public function test_el_correo_sigue_siendo_unico_al_editar(): void
    {
        $this->crearUsuario(['email' => 'ana@placasegura.test'])->assertCreated();
        $id = $this->crearUsuario(['email' => 'beto@placasegura.test'])->json('data.id');

        $this->putJson("/api/usuarios/{$id}", ['email' => 'ANA@placasegura.test'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        // Enviar su mismo correo no es un conflicto.
        $this->putJson("/api/usuarios/{$id}", ['email' => 'beto@placasegura.test'])->assertOk();
    }

    public function test_un_usuario_inexistente_responde_404(): void
    {
        $this->putJson('/api/usuarios/9999', ['nombre' => 'Nadie'])->assertNotFound();
    }

    public function test_un_operador_no_puede_administrar_usuarios(): void
    {
        $this->iniciarSesionComo('operador');

        $this->getJson('/api/usuarios')->assertForbidden();
        $this->crearUsuario()->assertForbidden();
        $this->putJson("/api/usuarios/{$this->administradorId}", ['nombre' => 'X'])->assertForbidden();
    }

    public function test_sin_sesion_responde_401(): void
    {
        $this->withToken('token-invalido')->getJson('/api/usuarios')->assertUnauthorized();
    }

    /**
     * @param  array<string, mixed>  $cambios
     */
    private function crearUsuario(array $cambios = []): TestResponse
    {
        return $this->postJson('/api/usuarios', array_merge([
            'nombre' => 'Operador Carril 2',
            'email' => 'operador2@placasegura.test',
            'password' => 'Clave1234',
            'rol' => 'operador',
        ], $cambios));
    }
}
