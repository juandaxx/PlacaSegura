<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Registro de auditoria de las anulaciones: quien anulo el cobro, cuando y por que
 * (documento de contexto, 7.5: motivo obligatorio y registro en auditoria).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('anulaciones_cobro', function (Blueprint $table): void {
            $table->id();
            // Un cobro se anula una sola vez.
            $table->foreignId('cobro_id')->unique()->constrained('cobros');
            $table->foreignId('usuario_id')->constrained('usuarios');
            $table->string('motivo', 255);
            $table->timestamp('fecha_hora')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('anulaciones_cobro');
    }
};
