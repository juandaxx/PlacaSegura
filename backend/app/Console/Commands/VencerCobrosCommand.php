<?php

namespace App\Console\Commands;

use App\Application\UseCases\VencerCobros;
use Illuminate\Console\Command;

/**
 * php artisan cobros:vencer
 *
 * El programador de tareas lo ejecuta cada dia al inicio del dia operativo
 * (routes/console.php). Tambien se puede ejecutar a mano.
 */
class VencerCobrosCommand extends Command
{
    protected $signature = 'cobros:vencer';

    protected $description = 'Pasa a vencido los cobros pagados de dias operativos anteriores (su pase ya termino).';

    public function handle(VencerCobros $vencerCobros): int
    {
        $cantidad = $vencerCobros->ejecutar();

        $this->info($cantidad === 1 ? '1 cobro pasó a vencido.' : "{$cantidad} cobros pasaron a vencido.");

        return self::SUCCESS;
    }
}
