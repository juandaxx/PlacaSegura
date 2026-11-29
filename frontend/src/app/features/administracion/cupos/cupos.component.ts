import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { take } from 'rxjs';
import { mensajeDeError } from '../../../core/api/api-errors';
import { AUTH_SERVICE, CapacityUpdate, LaneOption, PARKING_CAPACITY_SERVICE } from '../../../core/api/parking.services';
import { Cupo } from '../../../core/models/parking.models';

type TipoCarril = LaneOption['tipo'];
import { InfoRowComponent } from '../../../shared/components/info-row.component';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

@Component({
  selector: 'app-cupos',
  imports: [DecimalPipe, TitleCasePipe, InfoRowComponent, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operación</p>
          <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Cupos y ocupación</h1>
          <p class="mt-2 text-sm text-muted">Consulta la disponibilidad actual y administra la capacidad por tipo de vehículo y los carriles de la sede.</p>
        </div>
        <label class="w-full max-w-xs text-sm font-medium text-ink">Sede
          <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="sedeId()" (change)="cambiarSede($event)" [disabled]="cargandoSedes() || !sedes().length">
            @for (sede of sedes(); track sede.id) { <option [value]="sede.id">{{ sede.nombre }}</option> }
          </select>
        </label>
      </header>

      @if (error()) { <app-status-banner kind="danger" title="No se pudo actualizar la información" [description]="error()!" icon="!" /> }
      @if (exito()) { <app-status-banner kind="success" title="Cambios guardados" [description]="exito()!" icon="✓" /> }

      @if (cargandoSedes() || cargandoCupos()) {
        <div class="rounded-card border border-line bg-surface p-6 text-muted" role="status">Cargando cupos de la sede…</div>
      } @else if (cupos().length) {
        <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de cupos">
          <article class="rounded-card border border-line bg-surface p-5 shadow-card">
            <p class="text-sm text-muted">Capacidad configurada</p>
            <p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ totalConfigurado() | number }}</p>
            <p class="mt-1 text-xs text-muted">{{ tiposSinLimite() }} tipos sin límite</p>
          </article>
          <article class="rounded-card border border-line bg-surface p-5 shadow-card">
            <p class="text-sm text-muted">Vehículos dentro</p>
            <p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ totalOcupados() | number }}</p>
            <p class="mt-1 text-xs text-muted">Según el último evento de cada placa</p>
          </article>
          <article class="rounded-card border border-line bg-surface p-5 shadow-card">
            <p class="text-sm text-muted">Cupos disponibles</p>
            <p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ totalDisponibles() === null ? 'Sin límite' : (totalDisponibles() | number) }}</p>
            <p class="mt-1 text-xs text-muted">{{ sedeSeleccionada()?.nombre }}</p>
          </article>
          <article class="rounded-card border border-line bg-surface p-5 shadow-card">
            <p class="text-sm text-muted">Ocupación de tipos limitados</p>
            <p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ porcentajeOcupacion() }}%</p>
            <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-primary transition-all" [style.width.%]="porcentajeOcupacion()"></div></div>
          </article>
        </section>

        @if (!puedeEditar()) {
          <app-status-banner kind="neutral" title="Vista de operador" description="La edición de los totales de cupos está disponible para el rol administrador." icon="i" />
        }

        <section aria-labelledby="detalle-cupos" class="space-y-4">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div><h2 id="detalle-cupos" class="font-heading text-lg font-semibold text-ink">Disponibilidad por vehículo</h2><p class="mt-1 text-sm text-muted">Los valores se muestran para la sede seleccionada.</p></div>
            @if (puedeEditar()) {
              <button type="button" class="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="guardando() || !tieneCambios() || entradasInvalidas()" (click)="guardarCambios()">
                {{ guardando() ? 'Guardando…' : 'Guardar cambios' }}
              </button>
            }
          </div>

          <div class="grid gap-4 lg:grid-cols-2">
            @for (cupo of cupos(); track cupo.tipo) {
              <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                <div class="flex items-start justify-between gap-4">
                  <div class="flex items-center gap-3">
                    <span class="grid size-11 place-items-center rounded-xl bg-blue-50 text-xl text-primary" aria-hidden="true">{{ iconoVehiculo(cupo.tipo) }}</span>
                    <div><h3 class="font-heading text-base font-semibold text-ink">{{ cupo.tipo | titlecase }}</h3><p class="mt-1 text-xs text-muted">Capacidad y uso actual</p></div>
                  </div>
                  @if (cupo.total !== null && estaSobreCupo(cupo)) {
                    <span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Sobre capacidad</span>
                  } @else {
                    <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{{ cupo.total === null ? 'Sin límite' : 'En operación' }}</span>
                  }
                </div>

                <div class="mt-5 grid grid-cols-3 gap-3">
                  <app-info-row label="Ocupados" [value]="cantidad(cupo.ocupados ?? ocupados(cupo))" />
                  <app-info-row label="Total" [value]="cantidad(cupo.total)" />
                  <app-info-row label="Disponibles" [value]="cantidad(cupo.disponibles)" />
                </div>

                @if (cupo.total !== null && cupo.total > 0) {
                  <div class="mt-5">
                    <div class="mb-2 flex justify-between text-xs text-muted"><span>{{ porcentaje(cupo) }}% ocupado</span><span>{{ cupo.ocupados ?? ocupados(cupo) }} / {{ cupo.total }}</span></div>
                    <div class="h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full transition-all" [class.bg-primary]="!estaSobreCupo(cupo)" [class.bg-amber-500]="estaSobreCupo(cupo)" [style.width.%]="porcentaje(cupo)"></div></div>
                  </div>
                }

                @if (puedeEditar()) {
                  <label class="mt-5 block border-t border-line pt-4 text-sm font-medium text-ink">Nuevo total de cupos
                    <input type="number" min="0" max="100000" step="1" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="edicion()[cupo.tipo] ?? ''" [placeholder]="cupo.total === null ? 'Sin límite configurado' : ''" (input)="cambiarTotal(cupo.tipo, $event)" />
                  </label>
                  @if (estaSobreCupo(cupo)) { <p class="mt-2 text-xs text-amber-800">Hay más vehículos dentro que el nuevo total. No se bloquearán sus salidas.</p> }
                }
              </article>
            }
          </div>
        </section>
      } @else {
        <div class="rounded-card border border-dashed border-line bg-surface p-8 text-center text-sm text-muted">No hay tipos de vehículo configurados para esta sede.</div>
      }

      @if (!cargandoSedes() && sedeId()) {
        <section aria-labelledby="carriles-heading" class="space-y-4">
          <div>
            <h2 id="carriles-heading" class="font-heading text-lg font-semibold text-ink">Carriles de la sede</h2>
            <p class="mt-1 text-sm text-muted">Por los carriles de entrada se registran los ingresos y por los de salida, las salidas.</p>
          </div>

          <div class="grid gap-4 lg:grid-cols-2">
            @for (grupo of gruposCarriles; track grupo.tipo) {
              <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                <div class="flex items-center justify-between gap-3">
                  <h3 class="font-heading text-base font-semibold text-ink">{{ grupo.titulo }}</h3>
                  <span class="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">{{ carrilesDe(grupo.tipo).length }}</span>
                </div>
                @if (cargandoCarriles()) {
                  <p class="mt-4 text-sm text-muted" role="status">Cargando carriles…</p>
                } @else if (carrilesDe(grupo.tipo).length) {
                  <ul class="mt-4 divide-y divide-line">
                    @for (carril of carrilesDe(grupo.tipo); track carril.id) {
                      <li class="flex items-center justify-between gap-3 py-2.5 text-sm"><span class="font-medium text-ink">{{ carril.nombre }}</span><span class="text-xs text-muted">#{{ carril.id }}</span></li>
                    }
                  </ul>
                } @else {
                  <p class="mt-4 text-sm text-muted">{{ grupo.vacio }}</p>
                }
              </article>
            }
          </div>

          @if (puedeEditar()) {
            <form class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6" (submit)="$event.preventDefault(); crearCarril()">
              <h3 class="font-heading text-base font-semibold text-ink">Nuevo carril</h3>
              <p class="mt-1 text-sm text-muted">Queda disponible de inmediato en las pantallas de entrada o salida de {{ sedeSeleccionada()?.nombre }}.</p>
              <div class="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
                <label class="text-sm font-medium text-ink">Nombre
                  <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" [value]="nuevoCarril().nombre" (input)="cambiarNombreCarril($event)" maxlength="50" placeholder="Ej. Entrada 2" autocomplete="off" />
                </label>
                <label class="text-sm font-medium text-ink">Tipo
                  <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal" [value]="nuevoCarril().tipo" (change)="cambiarTipoCarril($event)">
                    <option value="entrada">Entrada</option>
                    <option value="salida">Salida</option>
                  </select>
                </label>
                <button type="submit" class="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" [disabled]="creandoCarril() || !nombreCarrilValido()">{{ creandoCarril() ? 'Creando…' : 'Crear carril' }}</button>
              </div>
              @if (nombreCarrilRepetido()) { <p class="mt-2 text-xs text-red-700">Ya existe un carril con ese nombre en esta sede.</p> }
            </form>
          }
        </section>
      }
    </div>
  `,
})
export class CuposComponent implements OnInit {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly capacityService = inject(PARKING_CAPACITY_SERVICE);
  protected readonly sedes = signal<Array<{ id: number; nombre: string }>>([]);
  protected readonly sedeId = signal(0);
  protected readonly cupos = signal<Cupo[]>([]);
  protected readonly edicion = signal<Record<string, string>>({});
  protected readonly puedeEditar = signal(false);
  protected readonly cargandoSedes = signal(true);
  protected readonly cargandoCupos = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly sedeSeleccionada = computed(() => this.sedes().find(sede => sede.id === this.sedeId()));
  protected readonly gruposCarriles: ReadonlyArray<{ tipo: TipoCarril; titulo: string; vacio: string }> = [
    { tipo: 'entrada', titulo: 'Carriles de entrada', vacio: 'Esta sede no tiene carriles de entrada: no se pueden registrar ingresos.' },
    { tipo: 'salida', titulo: 'Carriles de salida', vacio: 'Esta sede no tiene carriles de salida: no se pueden registrar salidas.' },
  ];
  protected readonly carriles = signal<LaneOption[]>([]);
  protected readonly cargandoCarriles = signal(false);
  protected readonly creandoCarril = signal(false);
  protected readonly nuevoCarril = signal<{ nombre: string; tipo: TipoCarril }>({ nombre: '', tipo: 'entrada' });

  ngOnInit(): void {
    this.auth.currentUser().pipe(take(1)).subscribe(user => this.puedeEditar.set(user?.rol === 'administrador'));
    this.capacityService.sites().pipe(take(1)).subscribe({
      next: sedes => {
        this.sedes.set(sedes);
        this.cargandoSedes.set(false);
        if (sedes.length) {
          this.sedeId.set(sedes[0].id);
          this.cargarCupos(sedes[0].id);
          this.cargarCarriles(sedes[0].id);
        }
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar las sedes. Intenta de nuevo.')); this.cargandoSedes.set(false); },
    });
  }

  protected cambiarSede(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.sedeId.set(id);
    this.exito.set('');
    this.cargarCupos(id);
    this.cargarCarriles(id);
  }

  private cargarCarriles(siteId: number): void {
    this.cargandoCarriles.set(true);
    this.capacityService.lanes(siteId).pipe(take(1)).subscribe({
      next: lanes => { this.carriles.set(lanes); this.cargandoCarriles.set(false); },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar los carriles de esta sede.')); this.cargandoCarriles.set(false); },
    });
  }

  protected carrilesDe(tipo: TipoCarril): LaneOption[] { return this.carriles().filter(lane => lane.tipo === tipo); }

  protected cambiarNombreCarril(event: Event): void {
    this.nuevoCarril.update(value => ({ ...value, nombre: (event.target as HTMLInputElement).value }));
    this.exito.set('');
  }

  protected cambiarTipoCarril(event: Event): void {
    this.nuevoCarril.update(value => ({ ...value, tipo: (event.target as HTMLSelectElement).value as TipoCarril }));
  }

  /** El backend tampoco deja repetir el nombre en la sede, sin importar mayúsculas. */
  protected nombreCarrilRepetido(): boolean {
    const nombre = this.nuevoCarril().nombre.trim().toLowerCase();
    return !!nombre && this.carriles().some(lane => lane.nombre.toLowerCase() === nombre);
  }

  protected nombreCarrilValido(): boolean {
    const nombre = this.nuevoCarril().nombre.trim();
    return nombre.length > 0 && nombre.length <= 50 && !this.nombreCarrilRepetido();
  }

  protected crearCarril(): void {
    if (!this.puedeEditar() || !this.nombreCarrilValido() || !this.sedeId()) return;
    const { nombre, tipo } = this.nuevoCarril();
    this.creandoCarril.set(true);
    this.error.set('');
    this.exito.set('');
    this.capacityService.createLane({ sede_id: this.sedeId(), nombre: nombre.trim(), tipo }).pipe(take(1)).subscribe({
      next: lane => {
        this.carriles.update(lanes => [...lanes, lane]);
        this.nuevoCarril.set({ nombre: '', tipo });
        this.exito.set(`El carril de ${lane.tipo} "${lane.nombre}" se creó y ya se puede elegir en la pantalla de ${lane.tipo}.`);
        this.creandoCarril.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo crear el carril.')); this.creandoCarril.set(false); },
    });
  }

  private cargarCupos(siteId: number): void {
    this.cargandoCupos.set(true);
    this.error.set('');
    this.capacityService.getCapacity(siteId).pipe(take(1)).subscribe({
      next: cupos => {
        this.cupos.set(cupos);
        this.edicion.set(Object.fromEntries(cupos.map(cupo => [cupo.tipo, cupo.total === null ? '' : String(cupo.total)])));
        this.cargandoCupos.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron cargar los cupos de esta sede.')); this.cargandoCupos.set(false); },
    });
  }

  protected cambiarTotal(tipo: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.edicion.update(current => ({ ...current, [tipo]: value }));
    this.exito.set('');
  }

  protected tieneCambios(): boolean { return this.actualizaciones().length > 0; }

  protected entradasInvalidas(): boolean {
    return Object.values(this.edicion()).some(value => value !== '' && (!/^\d+$/.test(value) || Number(value) > 100000));
  }

  protected guardarCambios(): void {
    const changes = this.actualizaciones();
    if (!this.puedeEditar() || !changes.length || this.entradasInvalidas()) return;
    this.guardando.set(true);
    this.error.set('');
    this.exito.set('');
    this.capacityService.updateCapacity(this.sedeId(), changes).pipe(take(1)).subscribe({
      next: cupos => {
        this.cupos.set(cupos);
        this.edicion.set(Object.fromEntries(cupos.map(cupo => [cupo.tipo, cupo.total === null ? '' : String(cupo.total)])));
        this.exito.set('La capacidad de la sede se actualizó correctamente.');
        this.guardando.set(false);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudieron guardar los cambios. Verifica los valores e intenta de nuevo.')); this.guardando.set(false); },
    });
  }

  private actualizaciones(): CapacityUpdate[] {
    return this.cupos().flatMap(cupo => {
      const raw = this.edicion()[cupo.tipo] ?? '';
      if (raw === '') return [];
      const total = Number(raw);
      return total !== cupo.total ? [{ tipo: cupo.tipo, total }] : [];
    });
  }

  protected ocupados(cupo: Cupo): number {
    if (cupo.ocupados !== undefined) return cupo.ocupados;
    if (cupo.total === null || cupo.disponibles === null) return 0;
    return cupo.total - cupo.disponibles;
  }

  protected estaSobreCupo(cupo: Cupo): boolean { return cupo.total !== null && this.ocupados(cupo) > cupo.total; }
  protected cantidad(value: number | null): string { return value === null ? 'Sin límite' : value.toLocaleString('es-CO'); }
  protected porcentaje(cupo: Cupo): number {
    if (!cupo.total) return 0;
    return Math.min(100, Math.round((this.ocupados(cupo) / cupo.total) * 100));
  }
  protected iconoVehiculo(tipo: string): string { return tipo.toLowerCase().includes('moto') ? '◉' : (tipo.toLowerCase().includes('bici') ? '▱' : '▰'); }

  protected totalConfigurado(): number { return this.cupos().reduce((sum, cupo) => sum + (cupo.total ?? 0), 0); }
  protected tiposSinLimite(): number { return this.cupos().filter(cupo => cupo.total === null).length; }
  protected totalOcupados(): number { return this.cupos().reduce((sum, cupo) => sum + this.ocupados(cupo), 0); }
  protected totalDisponibles(): number | null {
    if (this.tiposSinLimite()) return null;
    return this.cupos().reduce((sum, cupo) => sum + (cupo.disponibles ?? 0), 0);
  }
  protected porcentajeOcupacion(): number {
    const total = this.totalConfigurado();
    return total ? Math.min(100, Math.round((this.totalOcupados() / total) * 100)) : 0;
  }
}
