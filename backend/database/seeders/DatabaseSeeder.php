<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (!app()->environment(['local', 'testing'])) {
            return;
        }

        // Sedes, carriles, tipos de vehiculo, franjas, tarifas, cupos, configuracion
        // y los usuarios de prueba (administrador y operador).
        $this->call(DatosDemoSeeder::class);
    }
}
