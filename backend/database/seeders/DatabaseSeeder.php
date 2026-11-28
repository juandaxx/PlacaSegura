<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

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

        User::query()->updateOrCreate(
            ['email' => env('SEED_ADMIN_EMAIL', 'admin@placasegura.test')],
            [
                'nombre' => 'Administrador de prueba',
                'password' => Hash::make(env('SEED_ADMIN_PASSWORD', 'Cambiar123!')),
                'rol' => 'administrador',
                'activo' => true,
            ],
        );
    }
}
