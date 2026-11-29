import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin, take } from 'rxjs';
import { mensajeDeError } from '../../../core/api/api-errors';
import { AUTH_SERVICE, HorarioFranja, LANE_SERVICE, NombreFranja, TARIFF_SERVICE, TarifaConfigurada, cumpleReglaTarifaNocturna } from '../../../core/api/parking.services';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

@Component({
  selector: 'app-tarifas',
  imports: [DecimalPipe, TitleCasePipe, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administración</p>
          <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Tarifas y franjas</h1>
          <p class="mt-2 text-sm text-muted">Configura el valor por vehículo y el horario diurno y nocturno de cada sede.</p>
        </div>
        <label class="w-full max-w-xs text-sm font-medium text-ink">Sede
          <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="sedeId()" (change)="cambiarSede($event)" [disabled]="cargando() || !sedes().length">
            @for (sede of sedes(); track sede.id) { <option [value]="sede.id">{{ sede.nombre }}</option> }
          </select>
        </label>
      </header>

      @if (error()) { <app-status-banner kind="danger" title="No se pudo guardar la configuración" [description]="error()!" icon="!" /> }
      @if (exito()) { <app-status-banner kind="success" title="Cambios guardados" [description]="exito()!" icon="✓" /> }

      @if (cargando()) {
        <div class="rounded-card border border-line bg-surface p-6 text-muted" role="status">Cargando tarifas y horarios…</div>
      } @else {
        @if (!puedeEditar()) {
          <app-status-banner kind="neutral" title="Vista de operador" description="Puedes consultar las tarifas vigentes. Su edición está disponible para el rol administrador." icon="i" />
        }

        <section aria-labelledby="tarifas-heading" class="space-y-4">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div><h2 id="tarifas-heading" class="font-heading text-lg font-semibold text-ink">Tarifas por vehículo</h2><p class="mt-1 text-sm text-muted">La tarifa nocturna debe ser menor que la diurna.</p></div>
            <span class="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-primary">{{ tarifas().length }} tarifas configuradas</span>
          </div>

          @if (tiposVehiculo().length) {
            <div class="grid gap-4 xl:grid-cols-2">
              @for (tipo of tiposVehiculo(); track tipo) {
                <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                  <h3 class="font-heading text-base font-semibold text-ink">{{ tipo | titlecase }}</h3>
                  <div class="mt-4 grid gap-3 sm:grid-cols-2">
                    @for (periodo of periodos; track periodo.id) {
                      <div class="rounded-xl border border-line bg-canvas/60 p-4">
                        <div class="flex items-center justify-between gap-2">
                          <p class="text-sm font-semibold text-ink">{{ periodo.label }}</p>
                          @if (tarifaPara(tipo, periodo.id); as tarifa) {
                            <span class="text-xs text-muted">#{{ tarifa.id }}</span>
                          }
                        </div>
                        @if (tarifaPara(tipo, periodo.id); as tarifa) {
                          <p class="mt-3 font-heading text-2xl font-semibold text-ink">{{ tarifa.valor | number:'1.0-2' }} <span class="text-xs font-medium text-muted">COP</span></p>
                          @if (puedeEditar()) {
                            <div class="mt-3 flex gap-2">
                              <label class="sr-only" [attr.for]="'tarifa-' + tarifa.id">Nuevo valor para {{ tipo }} {{ periodo.label }}</label>
                              <input [id]="'tarifa-' + tarifa.id" type="number" min="0" max="9999999999.99" step="0.01" class="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm" [value]="borradores()[tarifa.id] ?? tarifa.valor" (input)="cambiarValor(tarifa.id, $event)" />
                              <button type="button" class="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="guardandoTarifa() === tarifa.id || !tarifaValida(tarifa)" (click)="guardarTarifa(tarifa)">{{ guardandoTarifa() === tarifa.id ? '…' : 'Guardar' }}</button>
                            </div>
                            @if (avisoEdicion(tarifa); as aviso) { <p class="mt-2 text-xs text-red-700">{{ aviso }}</p> }
                          }
                        } @else {
                          <p class="mt-3 text-sm text-muted">Sin tarifa configurada</p>
                          @if (puedeEditar()) {
                            <div class="mt-3 flex gap-2">
                              <label class="sr-only" [attr.for]="'nueva-' + clave(tipo, periodo.id)">Valor para nueva tarifa de {{ tipo }} {{ periodo.label }}</label>
                              <input [id]="'nueva-' + clave(tipo, periodo.id)" type="number" min="0" max="9999999999.99" step="0.01" placeholder="Valor COP" class="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm" [value]="nuevasTarifas()[clave(tipo, periodo.id)] ?? ''" (input)="cambiarNuevaTarifa(tipo, periodo.id, $event)" />
                              <button type="button" class="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50" [disabled]="creandoTarifa() === clave(tipo, periodo.id) || !nuevaTarifaValida(tipo, periodo.id)" (click)="crearTarifa(tipo, periodo.id)">{{ creandoTarifa() === clave(tipo, periodo.id) ? '…' : 'Crear' }}</button>
                            </div>
                            @if (avisoRegla(tipo, periodo.id, nuevasTarifas()[clave(tipo, periodo.id)]); as aviso) { <p class="mt-2 text-xs text-red-700">{{ aviso }}</p> }
                          }
                        }
                      </div>
                    }
                  </div>
                </article>
              }
            </div>
          } @else {
            <div class="rounded-card border border-dashed border-line bg-surface p-8 text-center text-sm text-muted">No hay tarifas configuradas para esta sede.</div>
          }
        </section>

        <section aria-labelledby="franjas-heading" class="space-y-4">
          <div><h2 id="franjas-heading" class="font-heading text-lg font-semibold text-ink">Horarios de operación</h2><p class="mt-1 text-sm text-muted">Al guardar una franja, la otra se ajusta automáticamente para cubrir el resto del día.</p></div>
          <div class="grid gap-4 lg:grid-cols-2">
            @for (franja of franjas(); track franja.id) {
              <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                <div class="flex items-start justify-between gap-3">
                  <div><h3 class="font-heading text-base font-semibold text-ink">Franja {{ franja.nombre | titlecase }}</h3><p class="mt-1 text-sm text-muted">{{ franja.hora_inicio }} — {{ franja.hora_fin }}</p></div>
                  <span class="grid size-10 place-items-center rounded-xl bg-blue-50 text-primary" aria-hidden="true">{{ franja.nombre === 'diurna' ? '☀' : '☾' }}</span>
                </div>
                @if (puedeEditar()) {
                  <div class="mt-4 grid grid-cols-2 gap-3">
                    <label class="text-xs font-medium text-muted">Desde<input type="time" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink" [value]="borradoresHorario()[franja.id]?.inicio ?? franja.hora_inicio" (input)="cambiarHora(franja.id, 'inicio', $event)" /></label>
                    <label class="text-xs font-medium text-muted">Hasta<input type="time" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink" [value]="borradoresHorario()[franja.id]?.fin ?? franja.hora_fin" (input)="cambiarHora(franja.id, 'fin', $event)" /></label>
                  </div>
                  <button type="button" class="mt-4 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50" [disabled]="guardandoFranja() === franja.id || !horarioValido(franja) || !horarioCambio(franja)" (click)="guardarHorario(franja)">{{ guardandoFranja() === franja.id ? 'Guardando…' : 'Guardar horario' }}</button>
                }
              </article>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class TarifasComponent implements OnInit {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly lanes = inject(LANE_SERVICE);
  private readonly tariffService = inject(TARIFF_SERVICE);
  protected readonly periodos: ReadonlyArray<{ id: NombreFranja; label: string }> = [
    { id: 'diurna', label: 'Diurna' }, { id: 'nocturna', label: 'Nocturna' },
  ];
  protected readonly sedes = signal<Array<{ id: number; nombre: string }>>([]);
  private readonly tipos = signal<string[]>([]);
  protected readonly sedeId = signal(0);
  protected readonly tarifas = signal<TarifaConfigurada[]>([]);
  protected readonly franjas = signal<HorarioFranja[]>([]);
  protected readonly borradores = signal<Record<number, string>>({});
  protected readonly borradoresHorario = signal<Record<number, { inicio: string; fin: string }>>({});
  protected readonly nuevasTarifas = signal<Record<string, string>>({});
  protected readonly puedeEditar = signal(false);
  protected readonly cargando = signal(true);
  protected readonly guardandoTarifa = signal<number | null>(null);
  protected readonly creandoTarifa = signal<string | null>(null);
  protected readonly guardandoFranja = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly exito = signal('');

  ngOnInit(): void {
    this.auth.currentUser().pipe(take(1)).subscribe(user => this.puedeEditar.set(user?.rol === 'administrador'));
    forkJoin({ sedes: this.lanes.sites(), tipos: this.tariffService.vehicleTypes() }).pipe(take(1)).subscribe({
      next: ({ sedes, tipos }) => {
        this.sedes.set(sedes);
        this.tipos.set(tipos);
        if (sedes.length) {
          this.sedeId.set(sedes[0].id);
          this.cargarConfiguracion(sedes[0].id);
        } else {
          this.error.set('No hay sedes registradas.');
          this.cargando.set(false);
        }
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar las sedes ni los tipos de vehículo.')); this.cargando.set(false); },
    });
  }

  protected cambiarSede(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.sedeId.set(id);
    this.error.set('');
    this.exito.set('');
    this.cargarConfiguracion(id);
  }

  private cargarConfiguracion(siteId: number): void {
    this.cargando.set(true);
    this.tariffService.list(siteId).pipe(take(1)).subscribe({
      next: rates => {
        this.tarifas.set(rates);
        this.borradores.set(Object.fromEntries(rates.map(rate => [rate.id, String(rate.valor)])));
        this.cargando.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar las tarifas de la sede.')); this.cargando.set(false); },
    });
    this.tariffService.schedules().pipe(take(1)).subscribe({
      next: schedules => {
        this.franjas.set(schedules);
        this.borradoresHorario.set(Object.fromEntries(schedules.map(row => [row.id, { inicio: row.hora_inicio, fin: row.hora_fin }])));
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar los horarios de las franjas.')); this.cargando.set(false); },
    });
  }

  /**
   * Tipos del catálogo del backend, con su nombre exacto: es el que se envía al crear una tarifa
   * (en la base puede ser "Carro" y no "carro").
   */
  protected tiposVehiculo(): string[] { return [...new Set([...this.tipos(), ...this.tarifas().map(rate => rate.tipo_vehiculo)])]; }
  protected tarifaPara(tipo: string, franja: NombreFranja): TarifaConfigurada | undefined {
    return this.tarifas().find(rate => rate.tipo_vehiculo === tipo && rate.franja === franja);
  }
  protected clave(tipo: string, franja: NombreFranja): string { return `${tipo}:${franja}`; }

  protected cambiarValor(id: number, event: Event): void {
    this.borradores.update(values => ({ ...values, [id]: (event.target as HTMLInputElement).value }));
    this.exito.set('');
  }

  protected tarifaValida(rate: TarifaConfigurada): boolean {
    const raw = this.borradores()[rate.id] ?? String(rate.valor);
    const value = Number(raw);
    return raw !== '' && Number.isFinite(value) && value >= 0 && value <= 9999999999.99 && value !== rate.valor
      && this.cumpleReglaNocturna(rate.tipo_vehiculo, rate.franja, value);
  }

  private cumpleReglaNocturna(tipo: string, franja: NombreFranja, valor: number): boolean {
    const contraria = this.tarifaPara(tipo, franja === 'diurna' ? 'nocturna' : 'diurna');
    return !contraria || cumpleReglaTarifaNocturna(franja, valor, contraria.valor);
  }

  protected avisoRegla(tipo: string, franja: NombreFranja, raw: string | undefined): string {
    if (raw === undefined || raw === '') return '';
    const valor = Number(raw);
    if (!Number.isFinite(valor) || this.cumpleReglaNocturna(tipo, franja, valor)) return '';
    const contraria = this.tarifaPara(tipo, franja === 'diurna' ? 'nocturna' : 'diurna');
    const referencia = (contraria?.valor ?? 0).toLocaleString('es-CO');
    return franja === 'nocturna'
      ? `Debe ser menor que la tarifa diurna (${referencia} COP).`
      : `Debe ser mayor que la tarifa nocturna (${referencia} COP).`;
  }

  protected avisoEdicion(rate: TarifaConfigurada): string {
    const raw = this.borradores()[rate.id];
    return raw === String(rate.valor) ? '' : this.avisoRegla(rate.tipo_vehiculo, rate.franja, raw);
  }

  protected guardarTarifa(rate: TarifaConfigurada): void {
    if (!this.puedeEditar() || !this.tarifaValida(rate)) return;
    this.guardandoTarifa.set(rate.id);
    this.error.set('');
    this.exito.set('');
    this.tariffService.update(rate.id, Number(this.borradores()[rate.id])).pipe(take(1)).subscribe({
      next: updated => {
        this.tarifas.update(rates => rates.map(item => item.id === updated.id ? updated : item));
        this.borradores.update(values => ({ ...values, [updated.id]: String(updated.valor) }));
        this.exito.set('La tarifa se actualizó correctamente.');
        this.guardandoTarifa.set(null);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo guardar el valor de la tarifa.')); this.guardandoTarifa.set(null); },
    });
  }

  protected cambiarNuevaTarifa(tipo: string, franja: NombreFranja, event: Event): void {
    const key = this.clave(tipo, franja);
    this.nuevasTarifas.update(values => ({ ...values, [key]: (event.target as HTMLInputElement).value }));
  }

  protected nuevaTarifaValida(tipo: string, franja: NombreFranja): boolean {
    const raw = this.nuevasTarifas()[this.clave(tipo, franja)] ?? '';
    const value = Number(raw);
    return raw !== '' && !this.tarifaPara(tipo, franja) && Number.isFinite(value) && value >= 0 && value <= 9999999999.99
      && this.cumpleReglaNocturna(tipo, franja, value);
  }

  protected crearTarifa(tipo: string, franja: NombreFranja): void {
    const key = this.clave(tipo, franja);
    if (!this.puedeEditar() || !this.nuevaTarifaValida(tipo, franja)) return;
    this.creandoTarifa.set(key);
    this.error.set('');
    this.exito.set('');
    this.tariffService.create({ sede_id: this.sedeId(), tipo_vehiculo: tipo, franja, valor: Number(this.nuevasTarifas()[key]) }).pipe(take(1)).subscribe({
      next: created => {
        this.tarifas.update(rates => [...rates, created]);
        this.nuevasTarifas.update(values => ({ ...values, [key]: '' }));
        this.exito.set('La nueva tarifa se creó correctamente.');
        this.creandoTarifa.set(null);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo crear la tarifa.')); this.creandoTarifa.set(null); },
    });
  }

  protected cambiarHora(id: number, field: 'inicio' | 'fin', event: Event): void {
    this.borradoresHorario.update(values => ({ ...values, [id]: { ...values[id], [field]: (event.target as HTMLInputElement).value } }));
    this.exito.set('');
  }

  private horarioEditado(schedule: HorarioFranja): { inicio: string; fin: string } {
    return this.borradoresHorario()[schedule.id] ?? { inicio: schedule.hora_inicio, fin: schedule.hora_fin };
  }

  protected horarioValido(schedule: HorarioFranja): boolean {
    const draft = this.horarioEditado(schedule);
    if (!/^\d{2}:\d{2}$/.test(draft.inicio) || !/^\d{2}:\d{2}$/.test(draft.fin) || draft.inicio === draft.fin) return false;
    return schedule.nombre === 'diurna' ? draft.inicio < draft.fin : draft.inicio > draft.fin;
  }

  protected horarioCambio(schedule: HorarioFranja): boolean {
    const draft = this.horarioEditado(schedule);
    return draft.inicio !== schedule.hora_inicio || draft.fin !== schedule.hora_fin;
  }

  protected guardarHorario(schedule: HorarioFranja): void {
    if (!this.puedeEditar() || !this.horarioValido(schedule) || !this.horarioCambio(schedule)) return;
    const draft = this.horarioEditado(schedule);
    this.guardandoFranja.set(schedule.id);
    this.error.set('');
    this.exito.set('');
    this.tariffService.updateSchedule(schedule.id, draft.inicio, draft.fin).pipe(take(1)).subscribe({
      next: schedules => {
        this.franjas.set(schedules);
        this.borradoresHorario.set(Object.fromEntries(schedules.map(row => [row.id, { inicio: row.hora_inicio, fin: row.hora_fin }])));
        this.exito.set('El horario se actualizó y la franja complementaria se ajustó automáticamente.');
        this.guardandoFranja.set(null);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo actualizar el horario. La franja diurna debe quedar dentro del mismo día y ambas franjas deben tener duración.')); this.guardandoFranja.set(null); },
    });
  }
}
