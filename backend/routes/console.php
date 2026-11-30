<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Al empezar el dia operativo (06:00 por defecto) vencen los pases del dia anterior.
// Lo ejecuta "php artisan schedule:work" (en Docker, el servicio scheduler).
Schedule::command('cobros:vencer')
    ->dailyAt((string) config('placasegura.hora_inicio_dia_operativo', '06:00'))
    ->withoutOverlapping();
