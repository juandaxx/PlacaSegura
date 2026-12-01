import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin, take } from 'rxjs';
import { mensajeDeError } from '../../../core/api/api-errors';
import { AUTH_SERVICE, EXIT_SERVICE, ExitResult, ExitSession, LaneOption, LaneSite } from '../../../core/api/parking.services';
import { Usuario } from '../../../core/models/parking.models';
import { isValidColombianPlate } from '../../../core/models/plate.validator';
import { PlateRead } from '../../../shared/services/plate-ocr.service';
import { CameraPanelComponent, DetectionBox } from '../../../shared/components/camera-panel.component';
import { InfoRowComponent } from '../../../shared/components/info-row.component';
import { PlateBadgeComponent } from '../../../shared/components/plate-badge.component';
import { StatusBannerComponent, StatusKind } from '../../../shared/components/status-banner.component';

interface Aviso { readonly kind: StatusKind; readonly title: string; readonly description: string; readonly icon: string; }

@Component({
  selector: 'app-salida',
  imports: [DecimalPipe, TitleCasePipe, CameraPanelComponent, InfoRowComponent, PlateBadgeComponent, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operación</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Carril de salida</h1>
        <p class="mt-2 text-sm text-muted">Consulta el vehículo y procesa su salida. La barrera abre si el cobro está pagado o no hay nada por pagar.</p>
      </header>

      @if (error()) {
        <app-status-banner kind="danger" title="No se pudo validar la salida" [description]="error()!" icon="!" />
      }

      @if (cargandoCatalogo()) {
        <div class="rounded-card border border-line bg-surface p-6 text-muted" role="status">Cargando sedes y carriles…</div>
      } @else {
        <section class="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)]" aria-label="Operación de salida">
          <app-camera-panel [lane]="carrilSeleccionado()?.nombre ?? 'Carril de salida'" [site]="sedeSeleccionada()?.nombre ?? 'Sede'" [bbox]="recuadroPlaca" (plateRead)="aplicarLectura($event)" />

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 class="font-heading text-lg font-semibold text-ink">Validar salida</h2>
            <p class="mt-1 text-sm text-muted">Centra la placa dentro del recuadro verde y pulsa «Leer placa». La imagen se procesa localmente; revisa el texto reconocido antes de consultar.</p>
            <form class="mt-5 space-y-4" (submit)="$event.preventDefault(); consultarSalida()">
              <label class="block text-sm font-medium text-ink">Sede
                <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="sedeId()" (change)="cambiarSede($event)" required>
                  @for (site of sedes(); track site.id) { <option [value]="site.id">{{ site.nombre }}</option> }
                </select>
              </label>
              <label class="block text-sm font-medium text-ink">Carril de salida
                <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="carrilId()" (change)="carrilId.set(+$any($event.target).value)" [disabled]="!carriles().length" required>
                  @for (lane of carriles(); track lane.id) { <option [value]="lane.id">{{ lane.nombre }}</option> }
                </select>
              </label>
              @if (!carriles().length) { <p class="text-sm text-amber-800">Esta sede no tiene carriles de salida configurados.</p> }
              <label for="placa-salida" class="block text-sm font-medium text-ink">Placa
                <input id="placa-salida" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placa()" (input)="escribirPlaca($event)" placeholder="ABC123 o ABC12D" maxlength="6" autocomplete="off" required />
              </label>
              @if (placa() && !placaValida()) { <p class="text-sm text-red-700">Formato inválido. Usa AAA123 para carro o AAA12A para moto.</p> }
              @if (lecturaHecha()) { <p class="text-sm text-muted">Confianza OCR: {{ (confianza() * 100) | number:'1.0-0' }}%. Si la corriges, se registrará como lectura manual.</p> }
              @else if (placa()) { <p class="text-sm text-muted">Placa escrita a mano: se registrará como lectura manual.</p> }
              <button class="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" type="submit" [disabled]="consultando() || !placaValida() || !sedeId()">
                {{ consultando() ? 'Consultando…' : 'Consultar vehículo' }}
              </button>
            </form>
          </article>
        </section>
      }

      @if (sesion(); as session) {
        <section class="space-y-4" aria-live="polite">
          @if (aviso(session); as notice) {
            <app-status-banner [kind]="notice.kind" [title]="notice.title" [description]="notice.description" [icon]="notice.icon" />
          }

          <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><h2 class="font-heading text-lg font-semibold text-ink">Detalle del vehículo</h2><p class="mt-1 text-sm text-muted">{{ sedeSeleccionada()?.nombre ?? 'Sede' }} · ingresó por el carril #{{ session.ingreso.carril_id }}</p></div>
              <app-plate-badge [plate]="session.placa" />
            </div>
            <div class="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <app-info-row label="Tipo de vehículo" [value]="vehicleLabel(session.tipo_vehiculo)" />
              <app-info-row label="Fecha de ingreso" [value]="fechaHora(session.ingreso.fecha_hora)" />
              <app-info-row label="Tiempo estacionado" [value]="duracion(session.minutos_dentro)" />
              <app-info-row label="Valor del cobro" [value]="session.cobro ? formatoDinero(session.cobro.valor) : 'Sin cobro'" />
            </div>
            <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <div class="text-sm text-muted">
                <p>Estado del cobro: <span class="font-semibold text-ink">{{ session.cobro ? (session.cobro.estado | titlecase) : 'Sin cobro' }}</span></p>
                @if (session.cobro?.pase_vigente_hasta; as paseHasta) { <p class="mt-1">Pase vigente hasta {{ fechaHora(paseHasta) }}</p> }
              </div>
              @if (salidaRegistrada(); as result) {
                <div class="flex flex-wrap items-center gap-3">
                  <p class="text-sm font-medium text-emerald-700">Evento de salida #{{ result.evento_id }}</p>
                  <button type="button" class="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas" (click)="nuevaConsulta()">Consultar otra placa</button>
                </div>
              } @else {
                <button type="button" class="rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="procesando() || requiereManual() || !carrilId()" (click)="procesarSalida(session)">
                  {{ procesando() ? 'Procesando…' : 'Procesar salida' }}
                </button>
              }
            </div>
          </article>
        </section>
      }

      @if (requiereManual()) {
        @if (resultado(); as pending) {
          <article class="rounded-card border border-amber-300 bg-amber-50 p-5 shadow-card sm:p-6">
            <h2 class="font-heading text-lg font-semibold text-ink">Confirmar placa con el operador</h2>
            <p class="mt-1 text-sm text-muted">La lectura quedó guardada como manual. Confirma o corrige la placa para decidir la salida.</p>
            <div class="mt-4 grid gap-4 sm:grid-cols-2">
              <label class="text-sm font-medium text-ink">Placa confirmada
                <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 uppercase" [value]="placaManual()" (input)="placaManual.set($any($event.target).value.toUpperCase())" maxlength="6" />
              </label>
              <div class="text-sm font-medium text-ink">Operador que confirma
                <p class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal text-muted">{{ operador()?.nombre ?? 'Sin sesión activa' }}</p>
              </div>
            </div>
            <button class="mt-4 rounded-lg bg-primary px-4 py-2.5 font-semibold text-white disabled:opacity-50" [disabled]="procesando() || !placaManualValida() || !operador()" (click)="confirmarManual(pending)">Confirmar lectura</button>
          </article>
        }
      }
    </div>
  `,
})
export class SalidaComponent implements OnInit {
  protected readonly recuadroPlaca: DetectionBox = { x: 16, y: 34, width: 68, height: 32 };
  private readonly auth = inject(AUTH_SERVICE);
  private readonly exitService = inject(EXIT_SERVICE);
  protected readonly sedes = signal<LaneSite[]>([]);
  protected readonly carriles = signal<LaneOption[]>([]);
  protected readonly sedeId = signal(0);
  protected readonly carrilId = signal(0);
  /** El backend registra la confirmacion manual a nombre del usuario de la sesion. */
  protected readonly operador = signal<Usuario | null>(null);
  protected readonly placa = signal('');
  protected readonly placaManual = signal('');
  protected readonly confianza = signal(0);
  protected readonly lecturaHecha = signal(false);
  protected readonly sesion = signal<ExitSession | null>(null);
  protected readonly resultado = signal<ExitResult | null>(null);
  protected readonly requiereManual = signal(false);
  protected readonly error = signal('');
  protected readonly cargandoCatalogo = signal(true);
  protected readonly consultando = signal(false);
  protected readonly procesando = signal(false);

  ngOnInit(): void {
    forkJoin({ sedes: this.exitService.sites(), usuario: this.auth.currentUser().pipe(take(1)) }).pipe(take(1)).subscribe({
      next: ({ sedes, usuario }) => {
        this.sedes.set(sedes);
        this.operador.set(usuario);
        this.sedeId.set(sedes[0]?.id ?? 0);
        if (sedes.length) this.cargarCarriles(sedes[0].id);
        else { this.error.set('No hay sedes registradas.'); this.cargandoCatalogo.set(false); }
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar las sedes. Verifica la API y que haya datos activos.')); this.cargandoCatalogo.set(false); },
    });
  }

  protected sedeSeleccionada(): LaneSite | undefined { return this.sedes().find(site => site.id === this.sedeId()); }
  protected carrilSeleccionado(): LaneOption | undefined { return this.carriles().find(lane => lane.id === this.carrilId()); }
  protected placaValida(): boolean { return isValidColombianPlate(this.placa()); }
  protected placaManualValida(): boolean { return isValidColombianPlate(this.placaManual()); }

  protected aplicarLectura(read: PlateRead): void {
    this.placa.set(read.placa);
    this.confianza.set(read.confianza);
    this.lecturaHecha.set(true);
    this.limpiarConsulta();
  }

  /**
   * Lo que escribe o corrige el operador ya no es la lectura del OCR: va con confianza 0 y queda
   * como lectura manual (F-06). La consulta anterior era de otra placa, así que se descarta.
   */
  protected escribirPlaca(event: Event): void {
    this.placa.set((event.target as HTMLInputElement).value.toUpperCase());
    this.confianza.set(0);
    this.lecturaHecha.set(false);
    this.limpiarConsulta();
  }

  /** La salida terminó: la barrera abrió en el último intento. */
  protected salidaRegistrada(): ExitResult | null {
    const result = this.resultado();
    return result?.barrera === 'abierta' ? result : null;
  }

  protected cambiarSede(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.sedeId.set(id);
    this.limpiarConsulta();
    this.cargarCarriles(id);
  }

  private cargarCarriles(siteId: number): void {
    this.cargandoCatalogo.set(true);
    this.exitService.lanes(siteId).pipe(take(1)).subscribe({
      next: lanes => { this.carriles.set(lanes); this.carrilId.set(lanes[0]?.id ?? 0); this.cargandoCatalogo.set(false); },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar los carriles de salida.')); this.cargandoCatalogo.set(false); },
    });
  }

  protected consultarSalida(): void {
    if (!this.placaValida() || !this.sedeId()) return;
    this.limpiarConsulta();
    this.consultando.set(true);
    this.exitService.lookup(this.placa(), this.sedeId()).pipe(take(1)).subscribe({
      next: session => {
        this.sesion.set(session);
        if (!session) this.error.set('No se encontró un ingreso activo para esta placa en la sede seleccionada.');
        this.consultando.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'Ocurrió un error al consultar el vehículo. Intenta de nuevo.')); this.consultando.set(false); },
    });
  }

  protected procesarSalida(session: ExitSession): void {
    if (!this.carrilId()) return;
    this.procesando.set(true);
    this.error.set('');
    this.exitService.registerExit({ placa: session.placa, confianza: this.confianza(), sede_id: this.sedeId(), carril_id: this.carrilId() }).pipe(take(1)).subscribe({
      next: result => this.aplicarResultado(result),
      error: error => this.mostrarError(error),
    });
  }

  protected confirmarManual(pending: ExitResult): void {
    const operador = this.operador();
    if (!this.placaManualValida() || !operador) return;
    this.procesando.set(true);
    this.error.set('');
    this.exitService.confirmManual(pending.evento_id, this.placaManual(), Number(operador.id)).pipe(take(1)).subscribe({
      next: result => this.aplicarResultado(result),
      error: error => this.mostrarError(error),
    });
  }

  protected nuevaConsulta(): void {
    this.limpiarConsulta();
    this.placa.set('');
  }

  private aplicarResultado(result: ExitResult): void {
    this.resultado.set(result);
    this.requiereManual.set(result.motivo === 'LECTURA_MANUAL');
    this.placaManual.set(result.placa);
    this.procesando.set(false);
  }

  private mostrarError(error: unknown): void {
    this.error.set(mensajeDeError(error, 'No se pudo registrar la salida. Intenta de nuevo.'));
    this.procesando.set(false);
  }

  private limpiarConsulta(): void {
    this.sesion.set(null);
    this.resultado.set(null);
    this.requiereManual.set(false);
    this.error.set('');
  }

  /** Mensaje del último intento de salida o, si aún no se procesa, lo que decidiría el carril. */
  protected aviso(session: ExitSession): Aviso {
    const result = this.resultado();
    if (result) {
      if (result.barrera === 'abierta') {
        return { kind: 'success', title: 'Salida autorizada: barrera abierta', description: `La barrera se abrió para ${result.placa}.`, icon: '✓' };
      }
      if (result.motivo === 'LECTURA_MANUAL') {
        return { kind: 'warning', title: 'Validación manual requerida', description: 'Confianza menor al umbral. El evento se guardó y requiere confirmación del operador.', icon: '!' };
      }
      if (result.motivo === 'COBRO_PENDIENTE') {
        return { kind: 'danger', title: 'Barrera cerrada: cobro pendiente', description: 'Registra el pago en el Portal de pagos y vuelve a procesar la salida.', icon: '!' };
      }
      return { kind: 'danger', title: 'Barrera cerrada', description: `Salida rechazada: ${result.motivo}.`, icon: '!' };
    }
    if (session.salida.motivo === 'COBRO_PENDIENTE') {
      return { kind: 'warning', title: 'Salida pendiente de pago', description: 'El cobro todavía no está pagado. Si procesas la salida, la barrera permanecerá cerrada.', icon: '!' };
    }
    if (session.salida.motivo === 'PASE_VIGENTE') {
      return { kind: 'success', title: 'Cobro pagado', description: 'El vehículo puede salir. Procesa la salida para abrir la barrera.', icon: '✓' };
    }
    return { kind: 'success', title: 'Sin cobro por pagar', description: 'El vehículo puede salir. Procesa la salida para abrir la barrera.', icon: '✓' };
  }

  protected vehicleLabel(type: string): string {
    if (type.toLowerCase().includes('moto')) return 'Motocicleta';
    if (type.toLowerCase().includes('carro') || type.toLowerCase().includes('auto')) return 'Automóvil';
    return type;
  }

  protected fechaHora(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  }

  protected duracion(minutos: number): string {
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    return horas ? `${horas} h ${resto} min` : `${resto} min`;
  }

  protected formatoDinero(value: number): string {
    return value.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  }
}
