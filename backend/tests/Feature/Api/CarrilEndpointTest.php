<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\IniciaSesion;
use Tests\TestCase;

class CarrilEndpointTest extends TestCase
{
    use IniciaSesion;
    use RefreshDatabase;

    private int $centroId;

    private int $carolaId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->centroId = DB::table('sedes')->insertGetId(['nombre' => 'Sede Centro', 'direccion' => 'Calle 1']);
        $this->carolaId = DB::table('sedes')->insertGetId(['nombre' => 'Sede Carola', 'direccion' => 'Calle 2']);
        DB::table('carriles')->insert([
            ['sede_id' => $this->centroId, 'nombre' => 'Entrada 1', 'tipo' => 'entrada'],
            ['sede_id' => $this->centroId, 'nombre' => 'Salida 1', 'tipo' => 'salida'],
        ]);

        $this->iniciarSesionComo('administrador');
    }

    public function test_sin_tipo_lista_los_carriles_de_entrada_y_salida_de_la_sede(): void
    {
        $this->getJson("/api/carriles?sede_id={$this->centroId}")
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonPath('0.nombre', 'Entrada 1')
            ->assertJsonPath('0.tipo', 'entrada')
            ->assertJsonPath('1.tipo', 'salida');

        $entradaId = DB::table('carriles')->where('nombre', 'Entrada 1')->value('id');
        $this->getJson("/api/carriles?sede_id={$this->centroId}&tipo=entrada")
            ->assertOk()
            ->assertExactJson([['id' => $entradaId, 'sede_id' => $this->centroId, 'nombre' => 'Entrada 1', 'tipo' => 'entrada']]);

        $this->getJson("/api/carriles?sede_id={$this->carolaId}")->assertOk()->assertExactJson([]);
    }

    public function test_el_administrador_crea_un_carril_y_aparece_en_la_lista_de_su_tipo(): void
    {
        $this->crearCarril(['nombre' => '  Entrada principal  '])
            ->assertCreated()
            ->assertJsonPath('sede_id', $this->carolaId)
            ->assertJsonPath('nombre', 'Entrada principal')
            ->assertJsonPath('tipo', 'entrada');

        $this->getJson("/api/carriles?sede_id={$this->carolaId}&tipo=entrada")
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.nombre', 'Entrada principal');
    }

    public function test_el_nombre_no_se_repite_en_la_misma_sede(): void
    {
        // En otra sede si se puede usar el mismo nombre.
        $this->crearCarril(['nombre' => 'Entrada 1'])->assertCreated();

        $this->crearCarril(['sede_id' => $this->centroId, 'nombre' => 'ENTRADA 1', 'tipo' => 'salida'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nombre' => 'Ya existe un carril llamado "ENTRADA 1" en esta sede.']);

        $this->assertSame(1, DB::table('carriles')->where('sede_id', $this->carolaId)->count());
        $this->assertSame(2, DB::table('carriles')->where('sede_id', $this->centroId)->count());
    }

    public function test_valida_los_datos_en_espanol(): void
    {
        $this->postJson('/api/carriles', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'sede_id' => 'Indica la sede del carril.',
                'nombre' => 'Indica el nombre del carril.',
                'tipo' => 'Indica si el carril es de entrada o de salida.',
            ]);

        $this->crearCarril(['sede_id' => 999, 'nombre' => str_repeat('x', 51), 'tipo' => 'peatonal'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'sede_id' => 'La sede seleccionada no existe.',
                'nombre' => 'El nombre del carril admite hasta 50 caracteres.',
                'tipo' => 'El tipo del carril debe ser entrada o salida.',
            ]);

        $this->getJson("/api/carriles?sede_id={$this->centroId}&tipo=peatonal")->assertUnprocessable();
    }

    public function test_el_operador_ve_los_carriles_pero_no_los_crea(): void
    {
        $this->iniciarSesionComo('operador');

        $this->getJson("/api/carriles?sede_id={$this->centroId}")->assertOk()->assertJsonCount(2);
        $this->crearCarril()->assertForbidden();
        $this->assertDatabaseCount('carriles', 2);
    }

    public function test_sin_sesion_responde_401(): void
    {
        $this->withToken('token-invalido')->postJson('/api/carriles', [])->assertUnauthorized();
    }

    /**
     * @param  array<string, mixed>  $cambios
     */
    private function crearCarril(array $cambios = []): TestResponse
    {
        return $this->postJson('/api/carriles', array_merge([
            'sede_id' => $this->carolaId,
            'nombre' => 'Entrada 1',
            'tipo' => 'entrada',
        ], $cambios));
    }
}
