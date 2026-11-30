<?php

namespace App\Providers;

use App\Domain\Contracts\ConsultaPagos;
use App\Domain\Contracts\ConsultasDashboard;
use App\Domain\Contracts\CobroRepository;
use App\Domain\Contracts\ConfiguracionOperativa;
use App\Domain\Contracts\ConsultaCobros;
use App\Domain\Contracts\ConsultaConfiguracion;
use App\Domain\Contracts\ConsultaEventos;
use App\Domain\Contracts\ConsultaTarifas;
use App\Domain\Contracts\CupoRepository;
use App\Domain\Contracts\EventoAccesoRepository;
use App\Domain\Contracts\FranjaRepository;
use App\Domain\Contracts\GestionCarriles;
use App\Domain\Contracts\GestionConfiguracion;
use App\Domain\Contracts\GestionCupos;
use App\Domain\Contracts\GestionFranjas;
use App\Domain\Contracts\GestionUsuarios;
use App\Domain\Contracts\GestorTransacciones;
use App\Domain\Contracts\PagoRepository;
use App\Domain\Contracts\Reloj;
use App\Domain\Contracts\TarifaRepository;
use App\Domain\Contracts\TipoVehiculoRepository;
use App\Domain\Tiempo\DiaOperativo;
use App\Infrastructure\Persistencia\DbGestorTransacciones;
use App\Infrastructure\Reloj\RelojSistema;
use App\Infrastructure\Repositories\DbConsultasDashboard;
use App\Infrastructure\Repositories\DbPagoRepository;
use App\Infrastructure\Repositories\EloquentCarrilRepository;
use App\Infrastructure\Repositories\EloquentCobroRepository;
use App\Infrastructure\Repositories\EloquentConfiguracionOperativa;
use App\Infrastructure\Repositories\EloquentCupoRepository;
use App\Infrastructure\Repositories\EloquentEventoAccesoRepository;
use App\Infrastructure\Repositories\EloquentFranjaRepository;
use App\Infrastructure\Repositories\EloquentPagoRepository;
use App\Infrastructure\Repositories\EloquentTarifaRepository;
use App\Infrastructure\Repositories\EloquentTipoVehiculoRepository;
use App\Infrastructure\Repositories\EloquentUsuarioRepository;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Implementacion concreta de cada contrato del dominio.
        $this->app->bind(Reloj::class, RelojSistema::class);
        $this->app->bind(GestorTransacciones::class, DbGestorTransacciones::class);
        $this->app->bind(PagoRepository::class, EloquentPagoRepository::class);
        $this->app->bind(TarifaRepository::class, EloquentTarifaRepository::class);
        $this->app->bind(ConsultaTarifas::class, EloquentTarifaRepository::class);
        $this->app->bind(ConsultasDashboard::class, DbConsultasDashboard::class);
        $this->app->singleton(DiaOperativo::class, fn () => new DiaOperativo(
            (string) config('placasegura.hora_inicio_dia_operativo', '06:00'),
        ));
        $this->app->bind(CobroRepository::class, EloquentCobroRepository::class);
        $this->app->bind(ConsultaCobros::class, EloquentCobroRepository::class);
        $this->app->bind(EventoAccesoRepository::class, EloquentEventoAccesoRepository::class);
        $this->app->bind(ConsultaEventos::class, EloquentEventoAccesoRepository::class);
        $this->app->bind(CupoRepository::class, EloquentCupoRepository::class);
        $this->app->bind(GestionCupos::class, EloquentCupoRepository::class);
        $this->app->bind(TipoVehiculoRepository::class, EloquentTipoVehiculoRepository::class);
        $this->app->bind(FranjaRepository::class, EloquentFranjaRepository::class);
        $this->app->bind(GestionFranjas::class, EloquentFranjaRepository::class);
        $this->app->bind(ConfiguracionOperativa::class, EloquentConfiguracionOperativa::class);
        $this->app->bind(ConsultaConfiguracion::class, EloquentConfiguracionOperativa::class);
        $this->app->bind(GestionConfiguracion::class, EloquentConfiguracionOperativa::class);
        $this->app->bind(GestionUsuarios::class, EloquentUsuarioRepository::class);
        $this->app->bind(GestionCarriles::class, EloquentCarrilRepository::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Detras de un proxy (Nginx en Docker) la IP real del cliente llega en X-Forwarded-For;
        // la usa, por ejemplo, el limite de intentos del inicio de sesion.
        $proxies = config('placasegura.proxies_confiables');
        if (is_string($proxies) && trim($proxies) !== '') {
            TrustProxies::at(trim($proxies) === '*' ? '*' : array_map('trim', explode(',', $proxies)));
        }
    }
}
