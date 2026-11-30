<?php

namespace Tests\Feature;

use App\Domain\Contracts\Reloj;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\IniciaSesion;
use Tests\Dobles\RelojFijo;
use Tests\TestCase;

/**
 * Pagado -> Vencido al terminar el dia operativo (php artisan cobros:vencer).
 */
class VencimientoCobrosTest extends TestCase
{
    use IniciaSesion;
    use RefreshDatabase;

    private RelojFijo $reloj;

    private int $sedeId;

    private int $entradaId;

    private int $salidaId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->reloj = new RelojFijo('2026-11-20 08:00:00');
        $this->app->instance(Reloj::class, $this->reloj);

        $this->sedeId = DB::table('sedes')->insertGetId(['nombre' => 'Sede Centro', 'direccion' => 'Calle 1']);
        $this->entradaId = DB::table('carriles')->insertGetId(['sede_id' => $this->sedeId, 'nombre' => 'Entrada 1', 'tipo' => 'entrada']);
        $this->salidaId = DB::table('carriles')->insertGetId(['sede_id' => $this->sedeId, 'nombre' => 'Salida 1', 'tipo' => 'salida']);
        $carroId = DB::table('tipos_vehiculo')->insertGetId(['nombre' => 'carro', 'patron_placa' => '^[A-Z]{3}[0-9]{3}$']);
        $diurnaId = DB::table('franjas')->insertGetId(['nombre' => 'diurna', 'hora_inicio' => '06:00:00', 'hora_fin' => '18:00:00']);
        $nocturnaId = DB::table('franjas')->insertGetId(['nombre' => 'nocturna', 'hora_inicio' => '18:00:00', 'hora_fin' => '06:00:00']);
        DB::table('tarifas')->insert([
            ['sede_id' => $this->sedeId, 'tipo_vehiculo_id' => $carroId, 'franja_id' => $diurnaId, 'valor' => 5000],
            ['sede_id' => $this->sedeId, 'tipo_vehiculo_id' => $carroId, 'franja_id' => $nocturnaId, 'valor' => 3000],
        ]);
        DB::table('configuracion')->insert(['clave' => 'umbral_confianza', 'valor' => '0.80']);

        $this->iniciarSesionComo('administrador');
    }

    public function test_el_comando_vence_los_pases_de_dias_anteriores_y_no_toca_las_deudas(): void
    {
        $pagado = $this->ingresar('ABC123');
        $this->pagar($pagado);
        $pendiente = $this->ingresar('DEF456');

        $this->reloj->fijar('2026-11-21 06:00:00');
        $this->artisan('cobros:vencer')->expectsOutput('1 cobro pasó a vencido.')->assertSuccessful();

        $this->assertDatabaseHas('cobros', ['id' => $pagado, 'estado' => 'vencido']);
        $this->assertDatabaseHas('cobros', ['id' => $pendiente, 'estado' => 'pendiente']);

        $this->artisan('cobros:vencer')->expectsOutput('0 cobros pasaron a vencido.')->assertSuccessful();
    }

    public function test_esta_programado_al_inicio_del_dia_operativo(): void
    {
        // Ejecutar un comando carga routes/console.php, donde se programan las tareas.
        $this->artisan('schedule:list')->assertSuccessful();

        $tarea = collect(app(Schedule::class)->events())
            ->first(fn ($evento) => str_contains((string) $evento->command, 'cobros:vencer'));

        $this->assertNotNull($tarea, 'cobros:vencer no esta programado.');
        $this->assertSame('0 6 * * *', $tarea->expression);
    }

    public function test_con_el_pase_vencido_el_vehiculo_que_sigue_adentro_paga_el_dia_nuevo(): void
    {
        $this->pagar($this->ingresar('ABC123'));

        $this->reloj->fijar('2026-11-21 09:00:00');
        $this->artisan('cobros:vencer')->assertSuccessful();

        // S-05: el pase de ayer vencio; la salida exige el cobro del dia en curso.
        $this->postJson('/api/accesos/salida', $this->lectura('ABC123', $this->salidaId))
            ->assertJsonPath('barrera', 'cerrada')
            ->assertJsonPath('motivo', 'COBRO_PENDIENTE')
            ->assertJsonPath('cobro.estado', 'pendiente');

        $this->getJson('/api/cobros?placa=ABC123&estado=vencido')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.dia_operativo', '2026-11-20');
    }

    public function test_un_cobro_vencido_no_se_vuelve_a_pagar_ni_se_anula(): void
    {
        $id = $this->ingresar('ABC123');
        $this->pagar($id);
        $this->reloj->fijar('2026-11-21 06:00:00');
        $this->artisan('cobros:vencer')->assertSuccessful();

        $this->postJson("/api/cobros/{$id}/pagos", ['medio' => 'efectivo', 'referencia' => 'OTRA-REF'])
            ->assertConflict()
            ->assertJsonPath('message', "El cobro {$id} está vencido; solo se puede pagar un cobro pendiente.");
        $this->patchJson("/api/cobros/{$id}/anular", ['motivo' => 'Prueba de anulación'])
            ->assertConflict();
    }

    private function ingresar(string $placa): int
    {
        return $this->postJson('/api/accesos/ingreso', $this->lectura($placa, $this->entradaId))
            ->assertJsonPath('barrera', 'abierta')
            ->json('cobro.id');
    }

    private function pagar(int $cobroId): void
    {
        $this->postJson("/api/cobros/{$cobroId}/pagos", ['medio' => 'efectivo', 'referencia' => "CAJA-{$cobroId}"])->assertCreated();
    }

    /**
     * @return array<string, mixed>
     */
    private function lectura(string $placa, int $carrilId): array
    {
        return ['placa' => $placa, 'confianza' => 0.95, 'sede_id' => $this->sedeId, 'carril_id' => $carrilId];
    }
}
