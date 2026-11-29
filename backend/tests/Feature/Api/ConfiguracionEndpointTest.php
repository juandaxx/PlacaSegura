<?php

namespace Tests\Feature\Api;

use App\Domain\Contracts\ConfiguracionOperativa;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\IniciaSesion;
use Tests\TestCase;

class ConfiguracionEndpointTest extends TestCase
{
    use IniciaSesion;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->iniciarSesionComo('administrador');
    }

    public function test_sin_valores_guardados_responde_los_de_config(): void
    {
        $this->iniciarSesionComo('operador');

        $this->getJson('/api/configuracion')
            ->assertOk()
            ->assertExactJson([
                'umbral_confianza' => 0.8,
                'hora_inicio_dia_operativo' => '06:00',
                'umbral_alerta_capacidad' => 90,
            ]);
    }

    public function test_el_administrador_guarda_los_umbrales(): void
    {
        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.9, 'umbral_alerta_capacidad' => 85])
            ->assertOk()
            ->assertJsonPath('umbral_confianza', 0.9)
            ->assertJsonPath('umbral_alerta_capacidad', 85)
            ->assertJsonPath('hora_inicio_dia_operativo', '06:00');

        $this->assertDatabaseHas('configuracion', ['clave' => 'umbral_confianza', 'valor' => '0.9']);
        $this->getJson('/api/configuracion')->assertJsonPath('umbral_alerta_capacidad', 85);

        // Guardar de nuevo actualiza las mismas claves.
        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.75, 'umbral_alerta_capacidad' => 95])->assertOk();
        $this->assertSame(2, DB::table('configuracion')->count());
    }

    public function test_el_carril_usa_el_umbral_guardado(): void
    {
        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.95, 'umbral_alerta_capacidad' => 90])->assertOk();

        $this->assertSame(0.95, app(ConfiguracionOperativa::class)->umbralConfianza());
    }

    public function test_el_dashboard_usa_los_umbrales_guardados(): void
    {
        $sedeId = DB::table('sedes')->insertGetId(['nombre' => 'Sede principal', 'direccion' => 'Calle 1']);
        $tipoId = DB::table('tipos_vehiculo')->insertGetId(['nombre' => 'carro', 'patron_placa' => '^[A-Z]{3}[0-9]{3}$']);
        $carrilId = DB::table('carriles')->insertGetId(['sede_id' => $sedeId, 'nombre' => 'Entrada 1', 'tipo' => 'entrada']);
        DB::table('eventos_acceso')->insert([
            'carril_id' => $carrilId, 'tipo_vehiculo_id' => $tipoId, 'placa' => 'ABC123', 'tipo' => 'ingreso',
            'confianza' => 0.85, 'lectura_manual' => false, 'fecha_hora' => '2026-11-20 09:00:00',
        ]);
        $resumen = "/api/dashboard/resumen?sede_id={$sedeId}&desde=2026-11-20&hasta=2026-11-20";

        // Con el umbral por defecto (0.8) la lectura de 0.85 no es de baja confianza.
        $this->getJson($resumen)->assertOk()->assertJsonCount(0, 'lecturas_manuales.recientes_baja_confianza');

        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.9, 'umbral_alerta_capacidad' => 75])->assertOk();

        $this->getJson($resumen)
            ->assertOk()
            ->assertJsonPath('umbral_alerta_capacidad', 75)
            ->assertJsonPath('lecturas_manuales.recientes_baja_confianza.0.placa', 'ABC123');
    }

    public function test_valida_los_rangos_y_no_deja_cambiar_la_hora_del_dia_operativo(): void
    {
        $this->putJson('/api/configuracion', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['umbral_confianza', 'umbral_alerta_capacidad']);

        // 70 es la escala 0-100: se rechaza para no mezclar escalas.
        $this->putJson('/api/configuracion', ['umbral_confianza' => 70, 'umbral_alerta_capacidad' => 120])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['umbral_confianza', 'umbral_alerta_capacidad']);

        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.8, 'umbral_alerta_capacidad' => 90, 'hora_inicio_dia_operativo' => '07:00'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['hora_inicio_dia_operativo']);

        $this->assertSame(0, DB::table('configuracion')->count());
    }

    public function test_el_operador_consulta_pero_no_cambia(): void
    {
        $this->iniciarSesionComo('operador');

        $this->getJson('/api/configuracion')->assertOk();
        $this->putJson('/api/configuracion', ['umbral_confianza' => 0.9, 'umbral_alerta_capacidad' => 85])->assertForbidden();
    }

    public function test_sin_sesion_responde_401(): void
    {
        $this->withToken('token-invalido')->getJson('/api/configuracion')->assertUnauthorized();
    }
}
