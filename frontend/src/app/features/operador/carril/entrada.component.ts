import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin, take } from 'rxjs';
import { ENTRY_LANE_SERVICE, EntryResult, LaneOption, LaneOperator, LaneSite } from '../../../core/api/parking.services';
import { PlateReading } from '../../../core/api/plate-ocr.service';
import { CameraPanelComponent } from '../../../shared/components/camera-panel.component';
import { InfoRowComponent } from '../../../shared/components/info-row.component';
import { PlateBadgeComponent } from '../../../shared/components/plate-badge.component';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';
import { isValidColombianPlate } from '../../../core/models/plate.validator';

@Component({
  selector: 'app-entrada',
  imports: [DecimalPipe, CameraPanelComponent, InfoRowComponent, PlateBadgeComponent, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operación</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Carril de entrada</h1>
        <p class="mt-2 text-sm text-muted">Lectura de placa simulada y validación de ingreso en el sistema.</p>
      </header>

      @if (error()) {
        <app-status-banner kind="danger" title="No se pudo completar la operación" [description]="error()!" icon="!" />
      }

      @if (cargandoCatalogo()) {
        <div class="rounded-card border border-line bg-surface p-6 text-muted" role="status">Cargando sedes y carriles…</div>
      } @else {
        <section class="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)]" aria-label="Operación de ingreso">
          <app-camera-panel [lane]="carrilSeleccionado()?.nombre ?? 'Carril de entrada'" [site]="sedeSeleccionada()?.nombre ?? 'Sede'" [recognizePlate]="true" (plateDetected)="actualizarLectura($event)" />

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 class="font-heading text-lg font-semibold text-ink">Registrar lectura</h2>
            <p class="mt-1 text-sm text-muted">Centra la placa dentro del recuadro. El OCR la leerá automáticamente; verifica la lectura antes de procesar el ingreso.</p>
            <form class="mt-5 space-y-4" (submit)="$event.preventDefault(); registrarIngreso()">
              <label class="block text-sm font-medium text-ink">Sede
                <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="sedeId()" (change)="cambiarSede($event)" required>
                  @for (site of sedes(); track site.id) { <option [value]="site.id">{{ site.nombre }}</option> }
                </select>
              </label>
              <label class="block text-sm font-medium text-ink">Carril de entrada
                <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="carrilId()" (change)="carrilId.set(+$any($event.target).value)" required>
                  @for (lane of carriles(); track lane.id) { <option [value]="lane.id">{{ lane.nombre }}</option> }
                </select>
              </label>
              <label class="block text-sm font-medium text-ink">Placa
                <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placa()" (input)="placa.set($any($event.target).value.toUpperCase())" placeholder="ABC123 o ABC12D" maxlength="6" autocomplete="off" required />
              </label>
              <label class="block text-sm font-medium text-ink">Confianza: {{ (confianza() * 100) | number:'1.0-0' }}%
                <input class="mt-2 w-full accent-primary" type="range" min="0" max="1" step="0.01" [value]="confianza()" (input)="confianza.set(+$any($event.target).value)" />
              </label>
              <button class="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" type="submit" [disabled]="procesando() || !carriles().length || !isValidPlate()">
                {{ procesando() ? 'Procesando…' : 'Procesar ingreso' }}
              </button>
              @if (placa() && !isValidPlate()) { <p class="text-sm text-red-700">Formato inválido. Usa AAA123 para carro o AAA12A para moto.</p> }
            </form>
          </article>
        </section>
      }

      @if (resultado(); as result) {
        <section class="space-y-4" aria-live="polite">
          <app-status-banner
            [kind]="result.barrera === 'abierta' ? 'success' : 'danger'"
            [title]="result.barrera === 'abierta' ? 'Barrera abierta: ingreso autorizado' : (result.motivo === 'LECTURA_MANUAL' ? 'Validación manual requerida' : (result.motivo === 'SIN_CUPO' ? 'Parqueadero lleno' : 'Barrera cerrada'))"
            [description]="mensajeResultado(result)"
            [icon]="result.barrera === 'abierta' ? '✓' : '!'"
          />
          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 class="font-heading text-lg font-semibold text-ink">Resultado registrado</h2>
            <div class="mt-4 flex flex-wrap items-center gap-4"><app-plate-badge [plate]="result.placa" /><span class="text-sm text-muted">Evento #{{ result.evento_id }}</span></div>
            <div class="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <app-info-row label="Tipo de vehículo" [value]="vehicleLabel(result.tipo_vehiculo)" />
              <app-info-row label="Lectura" [value]="result.lectura_manual ? 'Validada manualmente' : 'Automática/simulada'" />
              <app-info-row label="Franja / tarifa" [value]="result.cobro ? (result.cobro.franja + ' · $' + result.cobro.valor + ' (' + result.cobro.estado + ')') : 'Sin cobro generado'" />
              <app-info-row label="Barrera" [value]="result.barrera" />
            </div>
          </article>
        </section>
      }

      @if (requiereManual()) {
        @if (resultado(); as pending) {
        <article class="rounded-card border border-amber-300 bg-amber-50 p-5 shadow-card sm:p-6">
          <h2 class="font-heading text-lg font-semibold text-ink">Confirmar placa con el operador</h2>
          <p class="mt-1 text-sm text-muted">La lectura quedó guardada como manual. Confirma o corrige la placa para aplicar las validaciones de ingreso.</p>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <label class="text-sm font-medium text-ink">Placa confirmada
              <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placaManual()" (input)="placaManual.set($any($event.target).value.toUpperCase())" maxlength="6" />
            </label>
            <label class="text-sm font-medium text-ink">Operador
              <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="operadorId()" (change)="operadorId.set(+$any($event.target).value)">
                @for (operator of operadores(); track operator.id) { <option [value]="operator.id">{{ operator.nombre }}</option> }
              </select>
            </label>
          </div>
          <button class="mt-4 rounded-lg bg-primary px-4 py-2.5 font-semibold text-white disabled:opacity-50" [disabled]="procesando() || !isValidManualPlate() || !operadorId()" (click)="confirmarManual(pending)">Confirmar lectura</button>
        </article>
        }
      }
    </div>
  `,
})
export class EntradaComponent implements OnInit {
  private readonly laneService = inject(ENTRY_LANE_SERVICE);
  protected readonly sedes = signal<LaneSite[]>([]);
  protected readonly carriles = signal<LaneOption[]>([]);
  protected readonly operadores = signal<LaneOperator[]>([]);
  protected readonly sedeId = signal(0);
  protected readonly carrilId = signal(0);
  protected readonly operadorId = signal(0);
  protected readonly placa = signal('');
  protected readonly placaManual = signal('');
  protected readonly confianza = signal(0.98);
  protected readonly resultado = signal<EntryResult | null>(null);
  protected readonly cargandoCatalogo = signal(true);
  protected readonly procesando = signal(false);
  protected readonly error = signal('');
  protected readonly requiereManual = signal(false);

  ngOnInit(): void {
    forkJoin({ sedes: this.laneService.sites(), operadores: this.laneService.operators() }).pipe(take(1)).subscribe({
      next: ({ sedes, operadores }) => {
        this.sedes.set(sedes);
        this.operadores.set(operadores);
        this.operadorId.set(operadores[0]?.id ?? 0);
        this.sedeId.set(sedes[0]?.id ?? 0);
        if (sedes.length) this.cargarCarriles(sedes[0].id);
        else this.cargandoCatalogo.set(false);
      },
      error: () => { this.error.set('No se pudieron cargar sedes u operadores. Verifica la API y que haya datos activos.'); this.cargandoCatalogo.set(false); },
    });
  }

  protected sedeSeleccionada(): LaneSite | undefined { return this.sedes().find(site => site.id === this.sedeId()); }
  protected carrilSeleccionado(): LaneOption | undefined { return this.carriles().find(lane => lane.id === this.carrilId()); }
  protected isValidPlate(): boolean { return isValidColombianPlate(this.placa()); }
  protected isValidManualPlate(): boolean { return isValidColombianPlate(this.placaManual()); }

  protected actualizarLectura(reading: PlateReading): void {
    if (this.resultado()) return;
    this.placa.set(reading.placa);
    this.confianza.set(reading.confianza);
    this.error.set('');
  }

  protected cambiarSede(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.sedeId.set(id);
    this.cargarCarriles(id);
  }

  private cargarCarriles(siteId: number): void {
    this.cargandoCatalogo.set(true);
    this.laneService.lanes(siteId).pipe(take(1)).subscribe({
      next: lanes => { this.carriles.set(lanes); this.carrilId.set(lanes[0]?.id ?? 0); this.cargandoCatalogo.set(false); },
      error: () => { this.error.set('No se pudieron cargar los carriles de esta sede.'); this.cargandoCatalogo.set(false); },
    });
  }

  protected registrarIngreso(): void {
    if (!this.isValidPlate() || !this.sedeId() || !this.carrilId()) return;
    this.procesando.set(true);
    this.error.set('');
    this.resultado.set(null);
    this.laneService.registerEntry({ placa: this.placa(), confianza: this.confianza(), sede_id: this.sedeId(), carril_id: this.carrilId() }).pipe(take(1)).subscribe({
      next: result => this.aplicarResultado(result),
      error: error => this.mostrarError(error),
    });
  }

  protected confirmarManual(pending: EntryResult): void {
    if (!this.isValidManualPlate() || !this.operadorId()) return;
    this.procesando.set(true);
    this.error.set('');
    this.laneService.confirmManual(pending.evento_id, this.placaManual(), this.operadorId()).pipe(take(1)).subscribe({
      next: result => this.aplicarResultado(result),
      error: error => this.mostrarError(error),
    });
  }

  private aplicarResultado(result: EntryResult): void {
    this.resultado.set(result);
    this.requiereManual.set(result.motivo === 'LECTURA_MANUAL');
    this.placaManual.set(result.placa);
    this.procesando.set(false);
  }

  private mostrarError(error: unknown): void {
    const response = error instanceof HttpErrorResponse ? error : null;
    const messages = response?.error?.errors as Record<string, string[]> | undefined;
    this.error.set(messages ? Object.values(messages).flat().join(' ') : (response?.error?.message ?? 'No se pudo registrar la lectura. Revisa la configuración de tarifas y cupos.'));
    this.procesando.set(false);
  }

  protected vehicleLabel(type: string): string {
    if (type.toLowerCase().includes('moto')) return 'Motocicleta';
    if (type.toLowerCase().includes('carro') || type.toLowerCase().includes('auto')) return 'Automóvil';
    return type;
  }

  protected mensajeResultado(result: EntryResult): string {
    if (result.motivo === 'LECTURA_MANUAL') return 'Confianza menor al umbral. El evento se guardó y requiere confirmación del operador.';
    if (result.motivo === 'SIN_CUPO') return `No quedan cupos para ${this.vehicleLabel(result.tipo_vehiculo).toLowerCase()}.`;
    if (result.barrera === 'abierta') return result.cobro ? `Ingreso registrado. Cobro ${result.cobro.estado} por $${result.cobro.valor}.` : 'Ingreso registrado sin cobro pendiente.';
    return `Ingreso rechazado: ${result.motivo}.`;
  }
}
