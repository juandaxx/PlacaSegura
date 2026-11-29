import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { take } from 'rxjs';
import { AUTH_SERVICE, PAYMENT_SERVICE, PaymentResult } from '../../../core/api/parking.services';
import { Cobro } from '../../../core/models/parking.models';
import { isValidColombianPlate } from '../../../core/models/plate.validator';
import { InfoRowComponent } from '../../../shared/components/info-row.component';
import { PlateBadgeComponent } from '../../../shared/components/plate-badge.component';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

@Component({
  selector: 'app-portal-pagos',
  imports: [TitleCasePipe, InfoRowComponent, PlateBadgeComponent, StatusBannerComponent],
  template: `
    <div class="mx-auto max-w-5xl space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operación</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Portal de pagos</h1>
        <p class="mt-2 text-sm text-muted">Consulta el cobro pendiente por placa y registra el pago recibido en caja.</p>
      </header>

      @if (error()) { <app-status-banner kind="danger" title="No se pudo completar el pago" [description]="error()!" icon="!" /> }

      <section class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)]">
        <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
          <h2 class="font-heading text-lg font-semibold text-ink">Buscar cobro</h2>
          <p class="mt-1 text-sm text-muted">Ingresa la placa del vehículo para consultar su saldo pendiente.</p>
          <form class="mt-5 space-y-4" (submit)="$event.preventDefault(); buscarCobro()">
            <label for="placa-pago" class="block text-sm font-medium text-ink">Placa del vehículo</label>
            <div class="flex flex-col gap-3 sm:flex-row">
              <input id="placa-pago" class="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placa()" (input)="placa.set($any($event.target).value.toUpperCase())" placeholder="ABC123 o ABC12D" maxlength="6" autocomplete="off" required />
              <button class="rounded-lg bg-primary px-5 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" type="submit" [disabled]="consultando() || !placaValida()">{{ consultando() ? 'Consultando…' : 'Consultar' }}</button>
            </div>
            @if (placa() && !placaValida()) { <p class="text-sm text-red-700">Formato inválido. Usa AAA123 para carro o AAA12A para moto.</p> }
            <p class="text-xs text-muted">Ejemplos de demostración: ABC123 y XYZ987 tienen cobros pendientes.</p>
          </form>
        </article>

        <aside class="rounded-card border border-blue-100 bg-blue-50 p-5 sm:p-6">
          <h2 class="font-heading text-base font-semibold text-ink">Pago en caja</h2>
          <p class="mt-2 text-sm leading-6 text-muted">Selecciona efectivo y registra el pago después de recibir el valor completo del cobro.</p>
          <div class="mt-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-white p-3.5">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary" aria-hidden="true">$</span>
            <div><p class="text-sm font-semibold text-ink">Efectivo</p><p class="mt-0.5 text-xs text-muted">Único medio habilitado en esta versión.</p></div>
          </div>
          <p class="mt-4 text-xs leading-5 text-muted">Esta pantalla no procesa tarjetas ni pagos en línea. El registro genera una referencia y un pase temporal.</p>
        </aside>
      </section>

      @if (busquedaRealizada() && !consultando() && !cobro()) {
        <app-status-banner kind="neutral" title="Sin cobros pendientes" description="No encontramos un cobro pendiente para esta placa." icon="i" />
      }

      @if (cobro(); as charge) {
        <section class="space-y-4" aria-live="polite">
          @if (resultado(); as result) {
            <app-status-banner kind="success" title="Pago registrado" [description]="'Cobro #' + result.cobro_id + ' pagado en efectivo. Referencia: ' + result.referencia" icon="✓" />
          } @else {
            <app-status-banner kind="warning" title="Cobro pendiente" description="Confirma el pago después de recibir el valor en efectivo." icon="!" />
          }

          <article class="overflow-hidden rounded-card border border-line bg-surface shadow-card">
            <div class="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5 sm:px-6">
              <div><p class="text-xs font-semibold uppercase tracking-wide text-muted">Resumen del cobro</p><h2 class="mt-1 font-heading text-lg font-semibold text-ink">Cobro #{{ charge.id }}</h2></div>
              <app-plate-badge [plate]="charge.placa" />
            </div>
            <div class="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
              <app-info-row label="Sede" [value]="charge.sede ?? 'Sede registrada'" />
              <app-info-row label="Tipo de vehículo" [value]="charge.tipoVehiculo ?? 'Vehículo'" />
              <app-info-row label="Día operativo" [value]="charge.diaOperativo ?? '—'" />
              <app-info-row label="Franja tarifaria" [value]="charge.tarifaAplicada | titlecase" />
            </div>
            <div class="flex flex-col gap-4 border-t border-line bg-canvas/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div><p class="text-xs text-muted">Total a recibir</p><p class="mt-1 font-heading text-3xl font-semibold text-ink">{{ formatoDinero(charge.valor) }}</p></div>
              @if (resultado(); as result) {
                <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><p class="font-semibold">Pase temporal activo</p><p class="mt-1 text-xs">Válido hasta {{ fechaPase(result.pase_vigente_hasta) }}</p></div>
              } @else {
                <button type="button" class="rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="procesando()" (click)="confirmarPago(charge)">{{ procesando() ? 'Registrando…' : 'Confirmar pago recibido' }}</button>
              }
            </div>
          </article>

          @if (resultado(); as result) {
            <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
              <div class="mb-4 flex items-center gap-3"><span class="grid size-10 place-items-center rounded-full bg-emerald-50 text-lg text-emerald-700" aria-hidden="true">✓</span><div><h2 class="font-heading text-base font-semibold text-ink">Comprobante de pago</h2><p class="mt-0.5 text-xs text-muted">Guarda la referencia para consultar la transacción.</p></div></div>
              <div class="grid gap-5 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
                <app-info-row label="Referencia" [value]="result.referencia" />
                <app-info-row label="Pago" [value]="'#' + result.pago_id" />
                <app-info-row label="Medio" [value]="result.medio | titlecase" />
                <app-info-row label="Pase vigente hasta" [value]="fechaPase(result.pase_vigente_hasta)" />
              </div>
              <button type="button" class="mt-5 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas" (click)="nuevaConsulta()">Consultar otra placa</button>
            </article>
          }
        </section>
      }
    </div>
  `,
})
export class PortalPagosComponent implements OnInit {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly payments = inject(PAYMENT_SERVICE);
  protected readonly placa = signal('ABC123');
  protected readonly cobro = signal<Cobro | null>(null);
  protected readonly resultado = signal<PaymentResult | null>(null);
  protected readonly error = signal('');
  protected readonly consultando = signal(false);
  protected readonly procesando = signal(false);
  protected readonly busquedaRealizada = signal(false);
  private readonly usuarioId = signal(1);
  private referenciaActual = '';

  ngOnInit(): void {
    this.auth.currentUser().pipe(take(1)).subscribe(user => {
      const id = Number(user?.id);
      if (Number.isFinite(id) && id > 0) this.usuarioId.set(id);
    });
  }

  protected placaValida(): boolean { return isValidColombianPlate(this.placa()); }

  protected buscarCobro(): void {
    if (!this.placaValida()) return;
    this.consultando.set(true);
    this.busquedaRealizada.set(true);
    this.cobro.set(null);
    this.resultado.set(null);
    this.error.set('');
    this.referenciaActual = '';
    this.payments.pendingCharge(this.placa()).pipe(take(1)).subscribe({
      next: charge => { this.cobro.set(charge); this.consultando.set(false); },
      error: () => { this.error.set('No se pudo consultar el cobro. Intenta nuevamente.'); this.consultando.set(false); },
    });
  }

  protected confirmarPago(charge: Cobro): void {
    if (charge.estado !== 'pendiente') return;
    if (!this.referenciaActual) this.referenciaActual = this.generarReferencia();
    this.procesando.set(true);
    this.error.set('');
    this.payments.registerPayment(charge.id, this.usuarioId(), this.referenciaActual).pipe(take(1)).subscribe({
      next: result => {
        this.resultado.set(result);
        this.cobro.update(current => current ? { ...current, estado: 'pagado' } : current);
        this.procesando.set(false);
      },
      error: () => { this.error.set('El pago no se registró. Verifica que el cobro siga pendiente y vuelve a intentar.'); this.procesando.set(false); },
    });
  }

  protected nuevaConsulta(): void {
    this.cobro.set(null);
    this.resultado.set(null);
    this.error.set('');
    this.busquedaRealizada.set(false);
    this.placa.set('');
    this.referenciaActual = '';
  }

  protected formatoDinero(value: number): string {
    return value.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  }

  protected fechaPase(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  }

  private generarReferencia(): string {
    return `PS-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}
