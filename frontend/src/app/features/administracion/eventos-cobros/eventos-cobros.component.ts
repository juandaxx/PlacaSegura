import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin, take } from 'rxjs';
import { mensajeDeError } from '../../../core/api/api-errors';
import { AUTH_SERVICE, ChargeLogEntry, EVENTS_AND_CHARGES_SERVICE, EventLogEntry, LARGO_MOTIVO_ANULACION } from '../../../core/api/parking.services';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

type ViewTab = 'eventos' | 'cobros';

@Component({
  selector: 'app-eventos-cobros',
  imports: [DecimalPipe, TitleCasePipe, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administración</p>
        <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Eventos y cobros</h1>
        <p class="mt-2 text-sm text-muted">Consulta los movimientos de los carriles y revisa los cobros asociados.</p>
      </header>

      @if (error()) { <app-status-banner kind="danger" title="No se pudo completar la operación" [description]="error()!" icon="!" /> }
      @if (mensaje()) { <app-status-banner kind="success" title="Cambios guardados" [description]="mensaje()!" icon="✓" /> }

      <section class="grid gap-4 sm:grid-cols-3" aria-label="Resumen de resultados">
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Eventos encontrados</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ eventos().length | number }}</p></article>
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Cobros encontrados</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ cobros().length | number }}</p></article>
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Lecturas manuales</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ lecturasManuales() | number }}</p></article>
      </section>

      <section class="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div class="flex border-b border-line px-4 pt-3 sm:px-6" role="tablist" aria-label="Tipo de registro">
          <button type="button" role="tab" [attr.aria-selected]="vista() === 'eventos'" class="border-b-2 px-4 py-3 text-sm font-semibold" [class.border-primary]="vista() === 'eventos'" [class.text-primary]="vista() === 'eventos'" [class.border-transparent]="vista() !== 'eventos'" [class.text-muted]="vista() !== 'eventos'" (click)="cambiarVista('eventos')">Eventos</button>
          <button type="button" role="tab" [attr.aria-selected]="vista() === 'cobros'" class="border-b-2 px-4 py-3 text-sm font-semibold" [class.border-primary]="vista() === 'cobros'" [class.text-primary]="vista() === 'cobros'" [class.border-transparent]="vista() !== 'cobros'" [class.text-muted]="vista() !== 'cobros'" (click)="cambiarVista('cobros')">Cobros</button>
        </div>

        <div class="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1fr)_180px_190px_auto_auto] sm:p-5">
          <label class="text-xs font-semibold text-muted">Placa
            <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal uppercase text-ink" [value]="placa()" (input)="placa.set($any($event.target).value.toUpperCase())" placeholder="Ej. ABC123" maxlength="10" />
          </label>
          <label class="text-xs font-semibold text-muted">Día operativo
            <input type="date" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="fecha()" (change)="fecha.set($any($event.target).value)" />
          </label>
          @if (vista() === 'eventos') {
            <label class="text-xs font-semibold text-muted">Movimiento
              <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="tipoEvento()" (change)="tipoEvento.set($any($event.target).value)"><option value="">Todos</option><option value="ingreso">Ingreso</option><option value="salida">Salida</option></select>
            </label>
          } @else {
            <label class="text-xs font-semibold text-muted">Estado del cobro
              <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="estadoCobro()" (change)="estadoCobro.set($any($event.target).value)"><option value="">Todos</option><option value="pendiente">Pendiente</option><option value="pagado">Pagado</option><option value="vencido">Vencido</option><option value="anulado">Anulado</option></select>
            </label>
          }
          <button type="button" class="self-end rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" [disabled]="cargando()" (click)="aplicarFiltros()">{{ cargando() ? 'Buscando…' : 'Aplicar filtros' }}</button>
          <button type="button" class="self-end rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas" (click)="limpiarFiltros()">Limpiar</button>
        </div>

        @if (cargando()) {
          <p class="p-8 text-center text-sm text-muted" role="status">Cargando registros…</p>
        } @else if (vista() === 'eventos') {
          @if (eventos().length) {
            <div class="overflow-x-auto">
              <table class="min-w-full text-left text-sm">
                <thead class="bg-canvas text-[11px] uppercase tracking-wide text-muted"><tr><th class="px-5 py-3">Fecha y hora</th><th class="px-5 py-3">Placa</th><th class="px-5 py-3">Movimiento</th><th class="px-5 py-3">Vehículo</th><th class="px-5 py-3">Carril / sede</th><th class="px-5 py-3">Lectura</th><th class="px-5 py-3">Barrera</th><th class="px-5 py-3"><span class="sr-only">Detalle</span></th></tr></thead>
                <tbody class="divide-y divide-line">
                  @for (evento of eventos(); track evento.id) {
                    <tr class="hover:bg-canvas/60">
                      <td class="whitespace-nowrap px-5 py-3 text-muted">{{ fechaHora(evento.fecha_hora) }}</td>
                      <td class="whitespace-nowrap px-5 py-3 font-mono font-semibold tracking-wide text-ink">{{ evento.placa }}</td>
                      <td class="px-5 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" [class.bg-blue-50]="evento.tipo === 'ingreso'" [class.text-blue-700]="evento.tipo === 'ingreso'" [class.bg-violet-50]="evento.tipo === 'salida'" [class.text-violet-700]="evento.tipo === 'salida'">{{ evento.tipo | titlecase }}</span></td>
                      <td class="whitespace-nowrap px-5 py-3 text-ink">{{ evento.tipo_vehiculo | titlecase }}</td>
                      <td class="whitespace-nowrap px-5 py-3 text-muted">{{ evento.carril_id }} / {{ evento.sede_id }}</td>
                      <td class="whitespace-nowrap px-5 py-3 text-muted">{{ evento.lectura_manual ? 'Manual' : 'Automática' }} · {{ confianza(evento.confianza) }}</td>
                      <td class="px-5 py-3"><span class="text-xs font-semibold" [class.text-emerald-700]="evento.barrera === 'abierta'" [class.text-red-700]="evento.barrera === 'cerrada'">{{ evento.barrera | titlecase }}</span></td>
                      <td class="whitespace-nowrap px-5 py-3"><button type="button" class="text-xs font-semibold text-primary hover:underline" (click)="seleccionarEvento(evento)">{{ eventoSeleccionado()?.id === evento.id ? 'Cerrar' : 'Ver detalle' }}</button></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else { <p class="p-8 text-center text-sm text-muted">No hay eventos para los filtros seleccionados.</p> }
        } @else {
          @if (cobros().length) {
            <div class="overflow-x-auto">
              <table class="min-w-full text-left text-sm">
                <thead class="bg-canvas text-[11px] uppercase tracking-wide text-muted"><tr><th class="px-5 py-3">Día operativo</th><th class="px-5 py-3">Placa</th><th class="px-5 py-3">Vehículo / franja</th><th class="px-5 py-3">Sede</th><th class="px-5 py-3">Valor</th><th class="px-5 py-3">Estado</th>@if (puedeAnular()) { <th class="px-5 py-3">Acción</th> }</tr></thead>
                <tbody class="divide-y divide-line">
                  @for (cobro of cobros(); track cobro.id) {
                    <tr class="hover:bg-canvas/60">
                      <td class="whitespace-nowrap px-5 py-3 text-muted">{{ cobro.diaOperativo }}</td>
                      <td class="whitespace-nowrap px-5 py-3 font-mono font-semibold tracking-wide text-ink">{{ cobro.placa }}</td>
                      <td class="whitespace-nowrap px-5 py-3 text-ink">{{ cobro.tarifa.tipo_vehiculo | titlecase }} · {{ cobro.tarifa.franja | titlecase }}</td>
                      <td class="whitespace-nowrap px-5 py-3 text-muted">{{ cobro.sede ?? ('Sede #' + cobro.sede_id) }}</td>
                      <td class="whitespace-nowrap px-5 py-3 font-medium text-ink">{{ formatoDinero(cobro.valor) }}</td>
                      <td class="px-5 py-3">
                        <span class="rounded-full px-2.5 py-1 text-xs font-semibold" [class.bg-amber-50]="cobro.estado === 'pendiente'" [class.text-amber-800]="cobro.estado === 'pendiente'" [class.bg-emerald-50]="cobro.estado === 'pagado'" [class.text-emerald-800]="cobro.estado === 'pagado'" [class.bg-blue-50]="cobro.estado === 'vencido'" [class.text-blue-800]="cobro.estado === 'vencido'" [class.bg-slate-100]="cobro.estado === 'anulado'" [class.text-slate-700]="cobro.estado === 'anulado'" [attr.title]="cobro.estado === 'vencido' ? 'Pagado; su pase terminó con el día operativo' : null">{{ cobro.estado | titlecase }}</span>
                        @if (cobro.anulacion; as anulacion) {
                          <p class="mt-1.5 max-w-xs text-xs text-ink">Motivo: {{ anulacion.motivo }}</p>
                          <p class="mt-0.5 text-[11px] text-muted">{{ anulacion.usuario.nombre ?? ('Usuario #' + anulacion.usuario.id) }} · {{ fechaHora(anulacion.fecha_hora) }}</p>
                        }
                      </td>
                      @if (puedeAnular()) {
                        <td class="whitespace-nowrap px-5 py-3">
                          @if (cobro.estado === 'pendiente') {
                            @if (cobroAAnular()?.id === cobro.id) { <span class="text-xs font-semibold text-muted">Indica el motivo abajo</span> }
                            @else { <button type="button" class="text-xs font-semibold text-red-700 hover:underline" (click)="abrirAnulacion(cobro)">Anular</button> }
                          } @else { <span class="text-xs text-muted">—</span> }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else { <p class="p-8 text-center text-sm text-muted">No hay cobros para los filtros seleccionados.</p> }
        }
      </section>

      @if (cobroAAnular(); as cobro) {
        <article class="rounded-card border border-red-200 bg-surface p-5 shadow-card sm:p-6" aria-live="polite">
          <h2 class="font-heading text-lg font-semibold text-ink">Anular cobro #{{ cobro.id }}</h2>
          <p class="mt-1 text-sm text-muted">{{ cobro.placa }} · día operativo {{ cobro.diaOperativo }} · {{ formatoDinero(cobro.valor) }}. El motivo queda registrado con tu usuario, la fecha y la hora.</p>
          <label for="motivo-anulacion" class="mt-4 block text-sm font-medium text-ink">Motivo de la anulación
            <textarea id="motivo-anulacion" rows="3" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" [attr.maxlength]="largoMotivo.maximo" [value]="motivoAnulacion()" (input)="motivoAnulacion.set($any($event.target).value)" placeholder="Ej. Cortesía autorizada por la gerencia"></textarea>
          </label>
          <p class="mt-1 text-xs" [class.text-muted]="motivoValido()" [class.text-red-700]="!motivoValido()">{{ motivoAnulacion().trim().length }}/{{ largoMotivo.maximo }} caracteres · mínimo {{ largoMotivo.minimo }}</p>
          <div class="mt-4 flex flex-wrap gap-3">
            <button type="button" class="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="anulando() || !motivoValido()" (click)="anularCobro()">{{ anulando() ? 'Anulando…' : 'Confirmar anulación' }}</button>
            <button type="button" class="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas" [disabled]="anulando()" (click)="cancelarAnulacion()">Cancelar</button>
          </div>
        </article>
      }

      @if (eventoSeleccionado(); as evento) {
        <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6" aria-live="polite">
          <div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="font-heading text-lg font-semibold text-ink">Detalle del evento #{{ evento.id }}</h2><p class="mt-1 text-sm text-muted">{{ evento.placa }} · {{ evento.tipo | titlecase }}</p></div><button type="button" class="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:bg-canvas" (click)="eventoSeleccionado.set(null)">Cerrar</button></div>
          <div class="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div><p class="text-xs text-muted">Fecha y hora</p><p class="mt-1 text-sm font-medium text-ink">{{ fechaHora(evento.fecha_hora) }}</p></div>
            <div><p class="text-xs text-muted">Confianza</p><p class="mt-1 text-sm font-medium text-ink">{{ confianza(evento.confianza) }}</p></div>
            <div><p class="text-xs text-muted">Resultado</p><p class="mt-1 text-sm font-medium text-ink">{{ evento.motivo }}</p></div>
            <div><p class="text-xs text-muted">Barrera</p><p class="mt-1 text-sm font-medium text-ink">{{ evento.barrera | titlecase }}</p></div>
          </div>
        </article>
      }
    </div>
  `,
})
export class EventosCobrosComponent implements OnInit {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly recordsService = inject(EVENTS_AND_CHARGES_SERVICE);
  protected readonly vista = signal<ViewTab>('eventos');
  protected readonly eventos = signal<EventLogEntry[]>([]);
  protected readonly cobros = signal<ChargeLogEntry[]>([]);
  protected readonly eventoSeleccionado = signal<EventLogEntry | null>(null);
  protected readonly placa = signal('');
  protected readonly fecha = signal('');
  protected readonly tipoEvento = signal('');
  protected readonly estadoCobro = signal('');
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly puedeAnular = signal(false);
  protected readonly largoMotivo = LARGO_MOTIVO_ANULACION;
  /** Cobro con el panel de anulación abierto. */
  protected readonly cobroAAnular = signal<ChargeLogEntry | null>(null);
  protected readonly motivoAnulacion = signal('');
  protected readonly anulando = signal(false);
  protected readonly lecturasManuales = signal(0);

  ngOnInit(): void {
    this.auth.currentUser().pipe(take(1)).subscribe(user => this.puedeAnular.set(user?.rol === 'administrador'));
    this.aplicarFiltros();
  }

  protected cambiarVista(view: ViewTab): void {
    this.vista.set(view);
    this.mensaje.set('');
    this.eventoSeleccionado.set(null);
  }

  protected aplicarFiltros(): void {
    this.cargando.set(true);
    this.error.set('');
    const plate = this.placa().trim();
    forkJoin({
      eventos: this.recordsService.events({ placa: plate || undefined, fecha: this.fecha() || undefined, tipo: (this.tipoEvento() || undefined) as 'ingreso' | 'salida' | undefined }),
      cobros: this.recordsService.charges({ placa: plate || undefined, fecha: this.fecha() || undefined, estado: (this.estadoCobro() || undefined) as ChargeLogEntry['estado'] | undefined }),
    }).pipe(take(1)).subscribe({
      next: ({ eventos, cobros }) => {
        this.eventos.set(eventos);
        this.cobros.set(cobros);
        this.lecturasManuales.set(eventos.filter(event => event.lectura_manual).length);
        this.cargando.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar eventos y cobros. Intenta nuevamente.')); this.cargando.set(false); },
    });
  }

  protected limpiarFiltros(): void {
    this.placa.set('');
    this.fecha.set('');
    this.tipoEvento.set('');
    this.estadoCobro.set('');
    this.eventoSeleccionado.set(null);
    this.mensaje.set('');
    this.aplicarFiltros();
  }

  protected seleccionarEvento(event: EventLogEntry): void {
    this.eventoSeleccionado.set(this.eventoSeleccionado()?.id === event.id ? null : event);
  }

  protected abrirAnulacion(charge: ChargeLogEntry): void {
    this.cobroAAnular.set(charge);
    this.motivoAnulacion.set('');
    this.error.set('');
    this.mensaje.set('');
  }

  protected cancelarAnulacion(): void {
    this.cobroAAnular.set(null);
    this.motivoAnulacion.set('');
  }

  /** Mismo largo que exige el backend. */
  protected motivoValido(): boolean {
    const largo = this.motivoAnulacion().trim().length;
    return largo >= this.largoMotivo.minimo && largo <= this.largoMotivo.maximo;
  }

  protected anularCobro(): void {
    const charge = this.cobroAAnular();
    if (!this.puedeAnular() || !charge || charge.estado !== 'pendiente' || !this.motivoValido()) return;
    this.anulando.set(true);
    this.error.set('');
    this.mensaje.set('');
    this.recordsService.cancelCharge(charge.id, this.motivoAnulacion().trim()).pipe(take(1)).subscribe({
      next: updated => {
        this.cobros.update(rows => rows.map(row => row.id === updated.id ? updated : row));
        this.mensaje.set(`El cobro #${updated.id} de ${updated.placa} se anuló. Motivo: ${updated.anulacion?.motivo ?? this.motivoAnulacion().trim()}`);
        this.anulando.set(false);
        this.cancelarAnulacion();
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo anular el cobro. Solo se pueden anular cobros pendientes.')); this.anulando.set(false); },
    });
  }

  protected fechaHora(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  }
  protected confianza(value: number | null): string { return value === null ? '—' : `${Math.round(value * 100)}%`; }
  protected formatoDinero(value: number): string { return value.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }); }
}
