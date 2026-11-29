<?php

namespace App\Infrastructure\Repositories;

use App\Domain\Carril\Carril;
use App\Domain\Carril\TipoCarril;
use App\Domain\Contracts\GestionCarriles;
use App\Models\Carril as CarrilModelo;
use App\Models\Sede as SedeModelo;

/**
 * Carriles con el modelo Eloquent. El dominio solo ve la entidad Carril.
 */
final class EloquentCarrilRepository implements GestionCarriles
{
    public function listar(int $sedeId, ?TipoCarril $tipo = null): array
    {
        return CarrilModelo::where('sede_id', $sedeId)
            ->when($tipo !== null, fn ($consulta) => $consulta->where('tipo', $tipo->value))
            ->orderBy('id')
            ->get()
            ->map(fn (CarrilModelo $modelo) => $this->aCarril($modelo))
            ->all();
    }

    public function bloquearSede(int $sedeId): bool
    {
        return SedeModelo::whereKey($sedeId)->lockForUpdate()->exists();
    }

    public function nombreEnUso(int $sedeId, string $nombre): bool
    {
        return CarrilModelo::where('sede_id', $sedeId)
            ->whereRaw('LOWER(nombre) = ?', [mb_strtolower($nombre)])
            ->exists();
    }

    public function crear(int $sedeId, string $nombre, TipoCarril $tipo): Carril
    {
        return $this->aCarril(CarrilModelo::create([
            'sede_id' => $sedeId,
            'nombre' => $nombre,
            'tipo' => $tipo->value,
        ]));
    }

    private function aCarril(CarrilModelo $modelo): Carril
    {
        return new Carril(
            id: (int) $modelo->id,
            sedeId: (int) $modelo->sede_id,
            nombre: $modelo->nombre,
            tipo: TipoCarril::from($modelo->tipo),
        );
    }
}
