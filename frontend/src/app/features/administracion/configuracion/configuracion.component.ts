import { Component, OnInit, inject, signal } from '@angular/core';
import { take } from 'rxjs';
import { SYSTEM_CONFIGURATION_SERVICE, SystemConfiguration } from '../../../core/api/parking.services';
import { UiAccent, UiFontSize, UiPreferencesService, UiTheme } from '../../../core/preferences/ui-preferences.service';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

const DEFAULT_CONFIGURATION: SystemConfiguration = {
  umbral_confianza: 0.8,
  hora_inicio_dia_operativo: '06:00',
  umbral_alerta_capacidad: 90,
};

@Component({
  selector: 'app-configuracion',
  imports: [StatusBannerComponent],
  template: `
    <div class="mx-auto max-w-5xl space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administración</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Configuración</h1>
        <p class="mt-2 text-sm text-muted">Ajustes operativos que influyen en la lectura de placas, los cobros y las alertas.</p>
      </header>

      <app-status-banner kind="neutral" title="Modo de demostración" description="El backend aún no ofrece una ruta para guardar estos ajustes. Los cambios quedan en memoria y se pierden al recargar la página." icon="i" />
      @if (error()) { <app-status-banner kind="danger" title="No se pudo guardar la configuración" [description]="error()!" icon="!" /> }
      @if (mensaje()) { <app-status-banner kind="success" title="Configuración de demostración actualizada" [description]="mensaje()!" icon="✓" /> }

      @if (cargando()) {
        <div class="rounded-card border border-line bg-surface p-6 text-muted" role="status">Cargando configuración…</div>
      } @else {
        <section class="grid gap-4 sm:grid-cols-3" aria-label="Valores de configuración">
          <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Confianza mínima</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ confianzaPorcentaje() }}%</p><p class="mt-1 text-xs text-muted">Para aceptar una lectura automática</p></article>
          <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Inicio del día operativo</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ borrador().hora_inicio_dia_operativo }}</p><p class="mt-1 text-xs text-muted">Referencia para agrupar cobros</p></article>
          <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Alerta de capacidad</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ borrador().umbral_alerta_capacidad }}%</p><p class="mt-1 text-xs text-muted">Ocupación que activa el aviso</p></article>
        </section>

        <section class="space-y-4" aria-label="Ajustes operativos">
          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div class="flex items-start gap-4">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-lg text-primary" aria-hidden="true">◎</span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-heading text-base font-semibold text-ink">Umbral de confianza de lectura</h2><span class="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">{{ confianzaPorcentaje() }}%</span></div>
                <p class="mt-1 text-sm leading-6 text-muted">Las lecturas por debajo del umbral requieren revisión manual del operador.</p>
                <label for="umbral-confianza" class="sr-only">Umbral de confianza, porcentaje</label>
                <input id="umbral-confianza" class="mt-5 w-full accent-primary" type="range" min="50" max="100" step="1" [value]="confianzaPorcentaje()" (input)="cambiarConfianza($event)" />
                <div class="mt-1 flex justify-between text-xs text-muted"><span>50%</span><span>100%</span></div>
              </div>
            </div>
          </article>

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-lg text-amber-700" aria-hidden="true">◷</span>
              <div class="flex-1"><h2 class="font-heading text-base font-semibold text-ink">Inicio del día operativo</h2><p class="mt-1 text-sm leading-6 text-muted">Hora desde la que se cuenta el día operativo para los cobros del parqueadero.</p></div>
              <label for="inicio-dia" class="text-xs font-semibold text-muted">Hora de inicio<input id="inicio-dia" type="time" class="mt-1 block rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink" [value]="borrador().hora_inicio_dia_operativo" (input)="cambiarHora($event)" /></label>
            </div>
          </article>

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div class="flex items-start gap-4">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg text-emerald-700" aria-hidden="true">▥</span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-heading text-base font-semibold text-ink">Umbral de alerta de capacidad</h2><span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{{ borrador().umbral_alerta_capacidad }}%</span></div>
                <p class="mt-1 text-sm leading-6 text-muted">El dashboard avisa cuando la ocupación llega a este porcentaje de la capacidad configurada.</p>
                <label for="umbral-capacidad" class="sr-only">Umbral de alerta de capacidad, porcentaje</label>
                <input id="umbral-capacidad" class="mt-5 w-full accent-primary" type="range" min="50" max="100" step="1" [value]="borrador().umbral_alerta_capacidad" (input)="cambiarAlerta($event)" />
                <div class="mt-1 flex justify-between text-xs text-muted"><span>50%</span><span>100%</span></div>
              </div>
            </div>
          </article>
        </section>

        <section class="space-y-4" aria-labelledby="preferencias-heading">
          <div><h2 id="preferencias-heading" class="font-heading text-lg font-semibold text-ink">Preferencias de interfaz</h2><p class="mt-1 text-sm text-muted">Personaliza la apariencia. Estos cambios se guardan en este navegador y se aplican a todas las pantallas.</p></div>
          <div class="grid gap-4 lg:grid-cols-2">
            <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
              <div class="flex items-start justify-between gap-4">
                <div><h3 class="font-heading text-base font-semibold text-ink">Tema de color</h3><p class="mt-1 text-sm text-muted">Elige entre el modo claro y el modo oscuro.</p></div>
                <button type="button" class="inline-flex min-w-28 items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas" [attr.aria-pressed]="preferenciasVisuales().theme === 'dark'" (click)="alternarTema()"><span aria-hidden="true">{{ preferenciasVisuales().theme === 'dark' ? '☾' : '☀' }}</span>{{ preferenciasVisuales().theme === 'dark' ? 'Oscuro' : 'Claro' }}</button>
              </div>
            </article>

            <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
              <h3 class="font-heading text-base font-semibold text-ink">Tamaño del texto</h3><p class="mt-1 text-sm text-muted">Ajusta el tamaño en todas las pantallas.</p>
              <div class="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Tamaño del texto">
                @for (size of tamanosTexto; track size.value) {
                  <button type="button" class="rounded-lg border px-3 py-2 text-sm font-medium transition" [class.border-primary]="preferenciasVisuales().fontSize === size.value" [class.bg-primary]="preferenciasVisuales().fontSize === size.value" [class.text-white]="preferenciasVisuales().fontSize === size.value" [class.border-line]="preferenciasVisuales().fontSize !== size.value" [class.text-ink]="preferenciasVisuales().fontSize !== size.value" [attr.aria-pressed]="preferenciasVisuales().fontSize === size.value" (click)="cambiarTamanio(size.value)">{{ size.label }}</button>
                }
              </div>
            </article>

            <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 lg:col-span-2">
              <h3 class="font-heading text-base font-semibold text-ink">Color principal</h3><p class="mt-1 text-sm text-muted">Cambia el color de botones, enlaces y controles seleccionados.</p>
              <div class="mt-4 flex flex-wrap gap-3" role="group" aria-label="Paleta de color">
                @for (accent of coloresInterfaz; track accent.value) {
                  <button type="button" class="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-canvas" [attr.aria-label]="'Usar color ' + accent.label" [attr.aria-pressed]="preferenciasVisuales().accent === accent.value" (click)="cambiarColor(accent.value)">
                    <span class="size-5 rounded-full border border-black/10" [style.background-color]="accent.color" aria-hidden="true"></span>{{ accent.label }}
                    @if (preferenciasVisuales().accent === accent.value) { <span class="text-primary" aria-hidden="true">✓</span> }
                  </button>
                }
              </div>
            </article>
          </div>
        </section>

        <div class="flex flex-wrap justify-end gap-3">
          <button type="button" class="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-50" [disabled]="guardando()" (click)="restaurarValores()">Restaurar valores demo</button>
          <button type="button" class="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50" [disabled]="guardando() || !hayCambios() || !configuracionValida()" (click)="guardar()">{{ guardando() ? 'Guardando…' : 'Guardar cambios demo' }}</button>
        </div>
      }
    </div>
  `,
})
export class ConfiguracionComponent implements OnInit {
  private readonly configurationService = inject(SYSTEM_CONFIGURATION_SERVICE);
  private readonly uiPreferences = inject(UiPreferencesService);
  protected readonly preferenciasVisuales = this.uiPreferences.preferences;
  protected readonly tamanosTexto: ReadonlyArray<{ value: UiFontSize; label: string }> = [
    { value: 'small', label: 'Pequeño' }, { value: 'medium', label: 'Normal' }, { value: 'large', label: 'Grande' },
  ];
  protected readonly coloresInterfaz: ReadonlyArray<{ value: UiAccent; label: string; color: string }> = [
    { value: 'blue', label: 'Azul', color: '#2563eb' },
    { value: 'emerald', label: 'Verde', color: '#059669' },
    { value: 'violet', label: 'Violeta', color: '#7c3aed' },
    { value: 'rose', label: 'Rosa', color: '#e11d48' },
  ];
  protected readonly borrador = signal<SystemConfiguration>({ ...DEFAULT_CONFIGURATION });
  protected readonly inicial = signal<SystemConfiguration>({ ...DEFAULT_CONFIGURATION });
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly mensaje = signal('');

  ngOnInit(): void {
    this.configurationService.get().pipe(take(1)).subscribe({
      next: configuration => { this.borrador.set(configuration); this.inicial.set(configuration); this.cargando.set(false); },
      error: () => { this.error.set('No se pudieron cargar los valores de demostración.'); this.cargando.set(false); },
    });
  }

  protected confianzaPorcentaje(): number { return Math.round(this.borrador().umbral_confianza * 100); }
  protected alternarTema(): void { const theme: UiTheme = this.preferenciasVisuales().theme === 'dark' ? 'light' : 'dark'; this.uiPreferences.update({ theme }); }
  protected cambiarTamanio(fontSize: UiFontSize): void { this.uiPreferences.update({ fontSize }); }
  protected cambiarColor(accent: UiAccent): void { this.uiPreferences.update({ accent }); }
  protected cambiarConfianza(event: Event): void { this.actualizar({ umbral_confianza: Number((event.target as HTMLInputElement).value) / 100 }); }
  protected cambiarHora(event: Event): void { this.actualizar({ hora_inicio_dia_operativo: (event.target as HTMLInputElement).value }); }
  protected cambiarAlerta(event: Event): void { this.actualizar({ umbral_alerta_capacidad: Number((event.target as HTMLInputElement).value) }); }

  private actualizar(change: Partial<SystemConfiguration>): void {
    this.borrador.update(configuration => ({ ...configuration, ...change }));
    this.mensaje.set('');
  }

  protected hayCambios(): boolean { return JSON.stringify(this.borrador()) !== JSON.stringify(this.inicial()); }
  protected configuracionValida(): boolean {
    const value = this.borrador();
    return value.umbral_confianza >= 0.5 && value.umbral_confianza <= 1
      && /^\d{2}:\d{2}$/.test(value.hora_inicio_dia_operativo)
      && value.umbral_alerta_capacidad >= 50 && value.umbral_alerta_capacidad <= 100;
  }

  protected guardar(): void {
    if (!this.hayCambios() || !this.configuracionValida()) return;
    this.guardando.set(true);
    this.error.set('');
    this.configurationService.update(this.borrador()).pipe(take(1)).subscribe({
      next: configuration => {
        this.borrador.set(configuration);
        this.inicial.set(configuration);
        this.mensaje.set('Los valores de demostración se actualizaron en memoria. No afectan las lecturas ni los cobros reales del backend.');
        this.guardando.set(false);
      },
      error: () => { this.error.set('No se pudieron actualizar los valores de demostración.'); this.guardando.set(false); },
    });
  }

  protected restaurarValores(): void {
    this.borrador.set({ ...DEFAULT_CONFIGURATION });
    this.mensaje.set('Los valores de demostración volvieron a sus valores iniciales. Pulsa Guardar para aplicar el cambio en esta sesión.');
    this.error.set('');
  }
}
