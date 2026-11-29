import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { take } from 'rxjs';
import { EXIT_SERVICE, ExitResult, ExitSession } from '../../../core/api/parking.services';
import { isValidColombianPlate } from '../../../core/models/plate.validator';
import { CameraPanelComponent, DetectionBox } from '../../../shared/components/camera-panel.component';
import { InfoRowComponent } from '../../../shared/components/info-row.component';
import { PlateBadgeComponent } from '../../../shared/components/plate-badge.component';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

@Component({
  selector: 'app-salida',
  imports: [DecimalPipe, TitleCasePipe, CameraPanelComponent, InfoRowComponent, PlateBadgeComponent, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operación</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Carril de salida</h1>
        <p class="mt-2 text-sm text-muted">Consulta el estado del vehículo y autoriza su salida cuando el cobro esté pagado.</p>
      </header>

      <section class="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)]" aria-label="Operación de salida">
        <app-camera-panel lane="Carril de salida 1" site="Sede de demostración" [bbox]="recuadroPlaca" />

        <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
          <h2 class="font-heading text-lg font-semibold text-ink">Validar salida</h2>
          <p class="mt-1 text-sm text-muted">La cámara muestra video en vivo. Ingresa la placa para consultar el ingreso y el estado del cobro.</p>
          <form class="mt-5 space-y-4" (submit)="$event.preventDefault(); consultarSalida()">
            <label for="placa-salida" class="block text-sm font-medium text-ink">Placa</label>
            <input id="placa-salida" class="w-full rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placa()" (input)="placa.set($any($event.target).value.toUpperCase())" placeholder="ABC123 o ABC12D" maxlength="6" autocomplete="off" required />
            @if (placa() && !placaValida()) { <p class="text-sm text-red-700">Formato inválido. Usa AAA123 para carro o AAA12A para moto.</p> }
            <button class="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" type="submit" [disabled]="consultando() || !placaValida()">
              {{ consultando() ? 'Consultando…' : 'Consultar vehículo' }}
            </button>
            <p class="text-xs text-muted">Ejemplos de demostración: ABC123 (cobro pagado) y XYZ987 (cobro pendiente).</p>
          </form>
        </article>
      </section>

      @if (error()) {
        <app-status-banner kind="danger" title="No se pudo validar la salida" [description]="error()!" icon="!" />
      }

      @if (sesion(); as session) {
        <section class="space-y-4" aria-live="polite">
          @if (salida(); as result) {
            <app-status-banner kind="success" title="Salida autorizada" [description]="'La barrera se abrió para ' + result.placa + '.'" icon="✓" />
          } @else if (session.estado_cobro === 'pagado') {
            <app-status-banner kind="success" title="Cobro pagado" description="El vehículo puede salir. Confirma para abrir la barrera." icon="✓" />
          } @else {
            <app-status-banner kind="warning" title="Salida pendiente de pago" description="El cobro todavía no está pagado. La barrera permanecerá cerrada." icon="!" />
          }

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><h2 class="font-heading text-lg font-semibold text-ink">Detalle del vehículo</h2><p class="mt-1 text-sm text-muted">{{ session.sede }} · {{ session.carril }}</p></div>
              <app-plate-badge [plate]="session.placa" />
            </div>
            <div class="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <app-info-row label="Tipo de vehículo" [value]="session.tipo_vehiculo" />
              <app-info-row label="Fecha de ingreso" [value]="session.ingreso_fecha_hora" />
              <app-info-row label="Tiempo estacionado" [value]="session.tiempo_estacionado" />
              <app-info-row label="Valor del cobro" [value]="'$' + (session.valor | number:'1.0-0') + ' COP'" />
            </div>
            <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p class="text-sm text-muted">Estado del cobro: <span class="font-semibold text-ink">{{ session.estado_cobro | titlecase }}</span></p>
              @if (salida(); as result) {
                <p class="text-sm font-medium text-emerald-700">Evento de salida #{{ result.evento_id }}</p>
              } @else {
                <button type="button" class="rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="session.estado_cobro !== 'pagado' || procesando()" (click)="autorizarSalida()">
                  {{ procesando() ? 'Procesando…' : 'Autorizar salida' }}
                </button>
              }
            </div>
          </article>
        </section>
      }
    </div>
  `,
})
export class SalidaComponent {
  protected readonly recuadroPlaca: DetectionBox = { x: 16, y: 34, width: 68, height: 32 };
  private readonly exitService = inject(EXIT_SERVICE);
  protected readonly placa = signal('ABC123');
  protected readonly sesion = signal<ExitSession | null>(null);
  protected readonly salida = signal<ExitResult | null>(null);
  protected readonly error = signal('');
  protected readonly consultando = signal(false);
  protected readonly procesando = signal(false);

  protected placaValida(): boolean { return isValidColombianPlate(this.placa()); }

  protected consultarSalida(): void {
    if (!this.placaValida()) return;
    this.consultando.set(true);
    this.sesion.set(null);
    this.salida.set(null);
    this.error.set('');
    this.exitService.lookup(this.placa()).pipe(take(1)).subscribe({
      next: session => {
        this.sesion.set(session);
        if (!session) this.error.set('No se encontró un ingreso activo para esta placa.');
        this.consultando.set(false);
      },
      error: () => { this.error.set('Ocurrió un error al consultar el vehículo. Intenta de nuevo.'); this.consultando.set(false); },
    });
  }

  protected autorizarSalida(): void {
    const session = this.sesion();
    if (!session || session.estado_cobro !== 'pagado') return;
    this.procesando.set(true);
    this.error.set('');
    this.exitService.registerExit(session.placa).pipe(take(1)).subscribe({
      next: result => { this.salida.set(result); this.procesando.set(false); },
      error: () => { this.error.set('No se pudo registrar la salida. Intenta de nuevo.'); this.procesando.set(false); },
    });
  }
}
