<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Datos minimos para usar el sistema desde una base vacia: tipos de vehiculo,
 * franjas, configuracion, dos sedes con sus carriles, tarifas y cupos, y los
 * usuarios de prueba.
 *
 * Es idempotente: solo crea lo que falta. Si el administrador ya cambio una
 * tarifa, un cupo o una contrasena, no se sobrescribe. Docker lo ejecuta en
 * cada arranque (SEMBRAR_DATOS_DEMO=true) y localmente lo llama DatabaseSeeder.
 */
class DatosDemoSeeder extends Seeder
{
    /** Nombre => patron de placa colombiana (F-02). */
    private const TIPOS_VEHICULO = [
        'Carro' => '^[A-Z]{3}[0-9]{3}$',
        'Moto' => '^[A-Z]{3}[0-9]{2}[A-Z]$',
    ];

    /** S-01: diurna de 06:00 a 18:00 y nocturna de 18:00 a 06:00. */
    private const FRANJAS = [
        'diurna' => ['06:00:00', '18:00:00'],
        'nocturna' => ['18:00:00', '06:00:00'],
    ];

    private const SEDES = [
        'Sede Centro' => 'Calle 23 # 21-41, Manizales',
        'Sede Norte' => 'Avenida Santander # 65-15, Manizales',
    ];

    /** RN-01: la moto en $0; RN-02: la nocturna menor que la diurna. */
    private const TARIFAS = [
        'Carro' => ['diurna' => 5000, 'nocturna' => 3000],
        'Moto' => ['diurna' => 0, 'nocturna' => 0],
    ];

    private const CUPOS = ['Carro' => 20, 'Moto' => 10];

    private const CONFIGURACION = ['umbral_confianza' => '0.8', 'umbral_alerta_capacidad' => '90'];

    public function run(): void
    {
        DB::transaction(function (): void {
            $tipos = [];
            foreach (self::TIPOS_VEHICULO as $nombre => $patron) {
                $tipos[$nombre] = $this->tipoVehiculo($nombre, $patron);
            }

            $franjas = [];
            foreach (self::FRANJAS as $nombre => [$inicio, $fin]) {
                $franjas[$nombre] = $this->idOCrear('franjas', ['nombre' => $nombre], ['hora_inicio' => $inicio, 'hora_fin' => $fin]);
            }

            foreach (self::CONFIGURACION as $clave => $valor) {
                $this->idOCrear('configuracion', ['clave' => $clave], ['valor' => $valor], 'clave');
            }

            foreach (self::SEDES as $nombre => $direccion) {
                $sedeId = $this->idOCrear('sedes', ['nombre' => $nombre], ['direccion' => $direccion]);

                $this->idOCrear('carriles', ['sede_id' => $sedeId, 'nombre' => 'Entrada 1'], ['tipo' => 'entrada']);
                $this->idOCrear('carriles', ['sede_id' => $sedeId, 'nombre' => 'Salida 1'], ['tipo' => 'salida']);

                foreach (self::TARIFAS as $tipo => $valores) {
                    foreach ($valores as $franja => $valor) {
                        $this->idOCrear('tarifas', [
                            'sede_id' => $sedeId,
                            'tipo_vehiculo_id' => $tipos[$tipo],
                            'franja_id' => $franjas[$franja],
                        ], ['valor' => $valor]);
                    }
                }

                foreach (self::CUPOS as $tipo => $total) {
                    $this->idOCrear('cupos', ['sede_id' => $sedeId, 'tipo_vehiculo_id' => $tipos[$tipo]], ['total' => $total]);
                }
            }

            $this->usuario('Administrador de prueba', 'administrador', env('SEED_ADMIN_EMAIL', 'admin@placasegura.test'), env('SEED_ADMIN_PASSWORD', 'Cambiar123!'));
            $this->usuario('Operador de prueba', 'operador', env('SEED_OPERADOR_EMAIL', 'operador@placasegura.test'), env('SEED_OPERADOR_PASSWORD', 'Operador123!'));
        });
    }

    /**
     * Reutiliza el tipo aunque en la base este escrito con otra mayuscula ("carro" o "Carro"),
     * para no duplicar el patron de placa.
     */
    private function tipoVehiculo(string $nombre, string $patron): int
    {
        $existente = DB::table('tipos_vehiculo')->whereRaw('LOWER(nombre) = ?', [mb_strtolower($nombre)])->value('id');

        return $existente !== null
            ? (int) $existente
            : (int) DB::table('tipos_vehiculo')->insertGetId(['nombre' => $nombre, 'patron_placa' => $patron]);
    }

    /**
     * Id de la fila que coincide con $clave; si no existe, la crea con $clave + $valores.
     *
     * @param  array<string, mixed>  $clave
     * @param  array<string, mixed>  $valores
     */
    private function idOCrear(string $tabla, array $clave, array $valores, string $columnaId = 'id'): int|string
    {
        $existente = DB::table($tabla)->where($clave)->value($columnaId);
        if ($existente !== null) {
            return $existente;
        }

        if ($columnaId !== 'id') {
            DB::table($tabla)->insert([...$clave, ...$valores]);

            return $clave[$columnaId];
        }

        return (int) DB::table($tabla)->insertGetId([...$clave, ...$valores]);
    }

    private function usuario(string $nombre, string $rol, string $email, string $password): void
    {
        User::query()->firstOrCreate(
            ['email' => mb_strtolower($email)],
            ['nombre' => $nombre, 'password' => Hash::make($password), 'rol' => $rol, 'activo' => true],
        );
    }
}
