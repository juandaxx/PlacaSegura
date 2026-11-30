import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { InjectionToken, Provider, inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, forkJoin, map, of, tap, throwError } from 'rxjs';
import { AppliedRate, ChargeStatus, Cobro, Cupo, EstadoBarrera, EventoCarril, Usuario } from '../models/parking.models';
import { environment } from '../../../environments/environment';

export interface LaneSite { readonly id: number; readonly nombre: string; }
export interface LaneOption { readonly id: number; readonly sede_id: number; readonly nombre: string; readonly tipo: 'entrada' | 'salida'; }
export interface LaneOperator { readonly id: number; readonly nombre: string; readonly rol: 'operador'; }
export interface EntryReading { readonly placa: string; readonly confianza: number; readonly sede_id: number; readonly carril_id: number; }
export interface EntryResult {
  readonly evento_id: number;
  readonly barrera: 'abierta' | 'cerrada';
  readonly motivo: string;
  readonly placa: string;
  readonly tipo_vehiculo: string;
  readonly lectura_manual: boolean;
  readonly cobro: { readonly id: number; readonly valor: number; readonly estado: string; readonly franja: string; readonly tarifa_tipo_vehiculo: string } | null;
}
/** Vehículo dentro de la sede, tal como lo devuelve GET /api/accesos/estancia. */
export interface ExitSession {
  readonly placa: string;
  readonly sede_id: number;
  readonly tipo_vehiculo: string;
  readonly ingreso: { readonly evento_id: number; readonly carril_id: number; readonly fecha_hora: string; readonly lectura_manual: boolean };
  readonly minutos_dentro: number;
  readonly cobro: {
    readonly id: number;
    readonly valor: number;
    readonly estado: ChargeStatus;
    readonly franja: AppliedRate;
    readonly dia_operativo: string;
    readonly pase_vigente_hasta: string | null;
  } | null;
  /** Lo que decidiría el carril de salida ahora, sin contar la confianza de la lectura. */
  readonly salida: { readonly barrera: 'abierta' | 'cerrada'; readonly motivo: 'OK' | 'PASE_VIGENTE' | 'COBRO_PENDIENTE' };
}
/** La salida responde igual que el ingreso (ResultadoAcceso). */
export type ExitResult = EntryResult;
export interface ExitService {
  sites(): Observable<LaneSite[]>;
  /** Carriles de salida de la sede. */
  lanes(siteId: number): Observable<LaneOption[]>;
  /** null si la placa no tiene un ingreso activo en la sede. */
  lookup(plate: string, siteId: number): Observable<ExitSession | null>;
  registerExit(reading: EntryReading): Observable<ExitResult>;
  confirmManual(eventId: number, plate: string, operatorId: number): Observable<ExitResult>;
}

export interface AuthCredentials { readonly email: string; readonly password: string; }
export interface AuthService {
  /** Valida la sesión con el servidor (GET /auth/me). */
  currentUser(): Observable<Usuario | null>;
  /**
   * Usuario de la sesión ya validada, sin consultar al servidor. Los guards de las rutas
   * la validan antes de mostrar cada pantalla; sirve para el menú, que se dibuja en cada navegación.
   */
  sessionUser(): Observable<Usuario | null>;
  signIn(credentials: AuthCredentials): Observable<Usuario | null>;
  signOut(): Observable<void>;
}
export interface LaneService {
  latestEvent(lane: 'entrada' | 'salida'): Observable<EventoCarril>;
  barrierState(lane: 'entrada' | 'salida'): Observable<EstadoBarrera>;
  sites(): Observable<LaneSite[]>;
  lanes(siteId: number): Observable<LaneOption[]>;
  operators(): Observable<LaneOperator[]>;
  registerEntry(reading: EntryReading): Observable<EntryResult>;
  confirmManual(eventId: number, plate: string, operatorId: number): Observable<EntryResult>;
}
export interface CapacityUpdate { readonly tipo: string; readonly total: number; }
export interface NuevoCarril { readonly sede_id: number; readonly nombre: string; readonly tipo: 'entrada' | 'salida'; }
export interface ParkingCapacityService {
  sites(): Observable<LaneSite[]>;
  getCapacity(siteId: number): Observable<Cupo[]>;
  updateCapacity(siteId: number, updates: readonly CapacityUpdate[]): Observable<Cupo[]>;
  /** Carriles de entrada y de salida de la sede. */
  lanes(siteId: number): Observable<LaneOption[]>;
  createLane(lane: NuevoCarril): Observable<LaneOption>;
}
export interface PaymentResult {
  readonly pago_id: string | number;
  readonly cobro_id: string | number;
  readonly estado_cobro: 'pagado';
  readonly pase_vigente_hasta: string;
  readonly medio: 'efectivo';
  readonly referencia: string;
}
export interface PaymentService {
  pendingCharge(plate: string): Observable<Cobro | null>;
  registerPayment(chargeId: string | number, userId: number, reference: string): Observable<PaymentResult>;
}
export type NombreFranja = 'diurna' | 'nocturna';
export interface TarifaConfigurada {
  readonly id: number;
  readonly sede_id: number;
  readonly tipo_vehiculo: string;
  readonly franja: NombreFranja;
  readonly valor: number;
}
export interface HorarioFranja {
  readonly id: number;
  readonly nombre: NombreFranja;
  readonly hora_inicio: string;
  readonly hora_fin: string;
}
export interface NuevaTarifa {
  readonly sede_id: number;
  readonly tipo_vehiculo: string;
  readonly franja: NombreFranja;
  readonly valor: number;
}
/**
 * Regla del backend (PoliticaTarifaNocturna): la tarifa nocturna debe ser menor
 * que la diurna del mismo tipo de vehiculo, salvo que ambas sean gratuitas.
 */
export function cumpleReglaTarifaNocturna(franja: NombreFranja, valor: number, valorFranjaContraria: number): boolean {
  const [diurna, nocturna] = franja === 'diurna' ? [valor, valorFranjaContraria] : [valorFranjaContraria, valor];
  return (diurna === 0 && nocturna === 0) || nocturna < diurna;
}
export interface TarifaService {
  /** Nombres exactos del catálogo de tipos de vehículo (por ejemplo "Carro"). */
  vehicleTypes(): Observable<string[]>;
  list(siteId: number): Observable<TarifaConfigurada[]>;
  create(tarifa: NuevaTarifa): Observable<TarifaConfigurada>;
  update(id: number, valor: number): Observable<TarifaConfigurada>;
  schedules(): Observable<HorarioFranja[]>;
  updateSchedule(id: number, start: string, end: string): Observable<HorarioFranja[]>;
}
export interface EventLogEntry {
  readonly id: number;
  readonly sede_id: number;
  readonly carril_id: number;
  readonly placa: string;
  readonly tipo: 'ingreso' | 'salida';
  readonly tipo_vehiculo: string;
  readonly fecha_hora: string;
  readonly confianza: number | null;
  readonly lectura_manual: boolean;
  readonly usuario_id: number | null;
  readonly motivo: string;
  readonly barrera: 'abierta' | 'cerrada';
}
/** Registro de auditoría de una anulación: quién, cuándo y por qué. */
export interface AnulacionCobro {
  readonly motivo: string;
  readonly fecha_hora: string;
  readonly usuario: { readonly id: number; readonly nombre: string | null };
}
export interface ChargeLogEntry extends Cobro {
  readonly id: number;
  readonly sede_id: number;
  readonly diaOperativo: string;
  readonly evento_ingreso_id: number;
  readonly tarifa: { readonly id: number; readonly tipo_vehiculo: string; readonly franja: NombreFranja };
  readonly anulacion?: AnulacionCobro | null;
}
export interface EventFilters { readonly placa?: string; readonly fecha?: string; readonly tipo?: 'ingreso' | 'salida'; }
export interface ChargeFilters { readonly placa?: string; readonly fecha?: string; readonly estado?: ChargeStatus; }
/** El backend exige el motivo con este largo (PATCH /api/cobros/{id}/anular). */
export const LARGO_MOTIVO_ANULACION = { minimo: 5, maximo: 255 } as const;
export interface EventsAndChargesService {
  events(filters: EventFilters): Observable<EventLogEntry[]>;
  charges(filters: ChargeFilters): Observable<ChargeLogEntry[]>;
  cancelCharge(id: number, motivo: string): Observable<ChargeLogEntry>;
}
export interface UsuarioGestion extends Usuario {
  readonly email: string;
  readonly activo: boolean;
}
export interface NuevoUsuario {
  readonly nombre: string;
  readonly email: string;
  readonly password: string;
  readonly rol: 'operador' | 'administrador';
}
export interface CambiosUsuario {
  readonly nombre?: string;
  readonly email?: string;
  readonly password?: string;
  readonly rol?: 'operador' | 'administrador';
  readonly activo?: boolean;
}
export interface UsersService {
  list(): Observable<UsuarioGestion[]>;
  create(user: NuevoUsuario): Observable<UsuarioGestion>;
  update(id: string | number, changes: CambiosUsuario): Observable<UsuarioGestion>;
}
export interface SystemConfiguration {
  /** Confianza mínima del LPR, de 0 a 1. */
  readonly umbral_confianza: number;
  /** Fija en el backend: no se envía al guardar. */
  readonly hora_inicio_dia_operativo: string;
  /** Porcentaje entero de 50 a 100. */
  readonly umbral_alerta_capacidad: number;
}
/** Valores que el administrador puede cambiar (PUT /api/configuracion). */
export type CambiosConfiguracion = Pick<SystemConfiguration, 'umbral_confianza' | 'umbral_alerta_capacidad'>;
export interface SystemConfigurationService {
  get(): Observable<SystemConfiguration>;
  update(changes: CambiosConfiguracion): Observable<SystemConfiguration>;
}

/** Cobro tal como lo devuelve el backend (CobroResource). */
interface CobroApi {
  readonly id: number;
  readonly sede_id: number;
  readonly placa: string;
  readonly dia_operativo: string;
  readonly valor: number;
  readonly estado: ChargeStatus;
  readonly evento_ingreso_id: number;
  readonly tarifa: { readonly id: number; readonly tipo_vehiculo: string; readonly franja: NombreFranja };
  readonly anulacion: AnulacionCobro | null;
}

function aRegistroCobro(cobro: CobroApi, sedes: ReadonlyMap<number, string>): ChargeLogEntry {
  return {
    ...cobro,
    diaOperativo: cobro.dia_operativo,
    tarifaAplicada: cobro.tarifa.franja,
    tipoVehiculo: cobro.tarifa.tipo_vehiculo,
    sede: sedes.get(cobro.sede_id) ?? `Sede #${cobro.sede_id}`,
  };
}

/** Nombre de cada sede por id. Si el catálogo falla, los cobros muestran el id de la sede. */
function nombresDeSedes(http: HttpClient, apiUrl: string): Observable<ReadonlyMap<number, string>> {
  return http.get<{ sedes: LaneSite[] }>(`${apiUrl}/dashboard/sedes`).pipe(
    map(response => new Map(response.sedes.map(sede => [sede.id, sede.nombre] as const))),
    catchError(() => of(new Map<number, string>())),
  );
}

export const AUTH_SERVICE = new InjectionToken<AuthService>('AUTH_SERVICE');
export const LANE_SERVICE = new InjectionToken<LaneService>('LANE_SERVICE');
export const ENTRY_LANE_SERVICE = new InjectionToken<LaneService>('ENTRY_LANE_SERVICE');
export const EXIT_SERVICE = new InjectionToken<ExitService>('EXIT_SERVICE');
export const PARKING_CAPACITY_SERVICE = new InjectionToken<ParkingCapacityService>('PARKING_CAPACITY_SERVICE');
export const PAYMENT_SERVICE = new InjectionToken<PaymentService>('PAYMENT_SERVICE');
export const TARIFF_SERVICE = new InjectionToken<TarifaService>('TARIFF_SERVICE');
export const EVENTS_AND_CHARGES_SERVICE = new InjectionToken<EventsAndChargesService>('EVENTS_AND_CHARGES_SERVICE');
export const USERS_SERVICE = new InjectionToken<UsersService>('USERS_SERVICE');
export const SYSTEM_CONFIGURATION_SERVICE = new InjectionToken<SystemConfigurationService>('SYSTEM_CONFIGURATION_SERVICE');

export class MockAuthService implements AuthService {
  private readonly user = new BehaviorSubject<Usuario | null>(null);
  currentUser(): Observable<Usuario | null> { return this.user.asObservable(); }
  sessionUser(): Observable<Usuario | null> { return this.user.asObservable(); }
  signIn(credentials: AuthCredentials): Observable<Usuario | null> {
    const isAdmin = credentials.email.trim().toLowerCase().startsWith('admin@');
    const user: Usuario = {
      id: 1,
      nombre: isAdmin ? 'Administrador de demostración' : 'Operador de demostración',
      email: credentials.email,
      rol: isAdmin ? 'administrador' : 'operador',
    };
    this.user.next(user);
    return of(user);
  }
  signOut(): Observable<void> { this.user.next(null); return of(void 0); }
}

export class HttpAuthService implements AuthService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/auth`;
  private readonly user = new BehaviorSubject<Usuario | null>(null);

  currentUser(): Observable<Usuario | null> {
    if (!this.readToken()) {
      this.user.next(null);
      return of(null);
    }
    return this.http.get<{ user: Usuario }>(`${this.endpoint}/me`).pipe(
      map(response => response.user),
      tap(user => this.user.next(user)),
      catchError(() => { this.clearSession(); return of(null); }),
    );
  }

  sessionUser(): Observable<Usuario | null> {
    return this.user.asObservable();
  }

  signIn(credentials: AuthCredentials): Observable<Usuario | null> {
    return this.http.post<{ token: string; user: Usuario }>(`${this.endpoint}/login`, credentials).pipe(
      tap(response => {
        if (typeof localStorage !== 'undefined') localStorage.setItem('placasegura_token', response.token);
        this.user.next(response.user);
      }),
      map(response => response.user),
    );
  }

  signOut(): Observable<void> {
    if (!this.readToken()) { this.clearSession(); return of(void 0); }
    return this.http.post(`${this.endpoint}/logout`, {}).pipe(
      map(() => void 0),
      catchError(() => of(void 0)),
      tap(() => this.clearSession()),
    );
  }

  private readToken(): string | null {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem('placasegura_token');
  }

  private clearSession(): void {
    if (typeof localStorage !== 'undefined') localStorage.removeItem('placasegura_token');
    this.user.next(null);
  }
}

export class MockLaneService implements LaneService {
  sites(): Observable<LaneSite[]> { return of([{ id: 1, nombre: 'Sede de demostración' }]); }
  lanes(siteId: number): Observable<LaneOption[]> { return of([{ id: 1, sede_id: siteId, nombre: 'Carril de entrada 1', tipo: 'entrada' }]); }
  operators(): Observable<LaneOperator[]> { return of([{ id: 1, nombre: 'Operador de demostración', rol: 'operador' }]); }
  registerEntry(reading: EntryReading): Observable<EntryResult> {
    return of({ evento_id: Date.now(), barrera: 'abierta', motivo: 'ok', placa: reading.placa,
      tipo_vehiculo: /^[A-Z]{3}\d{3}$/.test(reading.placa) ? 'carro' : 'moto', lectura_manual: false,
      cobro: { id: Date.now(), valor: 5000, estado: 'pendiente', franja: 'diurna', tarifa_tipo_vehiculo: 'carro' } });
  }
  confirmManual(eventId: number, plate: string, _operatorId: number): Observable<EntryResult> {
    return of({ evento_id: eventId, barrera: 'abierta', motivo: 'OK', placa: plate,
      tipo_vehiculo: /^[A-Z]{3}\d{3}$/.test(plate) ? 'carro' : 'moto', lectura_manual: true, cobro: null });
  }
  latestEvent(lane: 'entrada' | 'salida'): Observable<EventoCarril> {
    return of({
      id: 'demo-event-1', tipo: lane, fecha: '2026-11-20T08:30:00-05:00', placa: 'ABC123',
      tipoVehiculo: 'carro', confianza: 0.98, lecturaManual: false, sedeNombre: 'Sede principal',
      carrilNombre: lane === 'entrada' ? 'Carril de entrada 1' : 'Carril de salida 1',
    });
  }
  barrierState(lane: 'entrada' | 'salida'): Observable<EstadoBarrera> {
    return of(lane === 'entrada' ? { abierta: true } : { abierta: false, motivo: 'Cobro pendiente' });
  }
}
function estanciaDePrueba(placa: string, estado: ChargeStatus, valor: number, motivo: ExitSession['salida']['motivo']): ExitSession {
  return {
    placa, sede_id: 1, tipo_vehiculo: 'carro',
    ingreso: { evento_id: 501, carril_id: 1, fecha_hora: '2026-11-29T07:05:00-05:00', lectura_manual: false },
    minutos_dentro: 75,
    cobro: { id: 801, valor, estado, franja: 'diurna', dia_operativo: '2026-11-29', pase_vigente_hasta: estado === 'pagado' ? '2026-11-30T05:59:59-05:00' : null },
    salida: { barrera: motivo === 'COBRO_PENDIENTE' ? 'cerrada' : 'abierta', motivo },
  };
}

/** Imita las reglas del backend: ABC123 ya pagó y XYZ987 tiene el cobro pendiente. */
export class MockExitService implements ExitService {
  private readonly sessions = new Map<string, ExitSession>([
    ['ABC123', estanciaDePrueba('ABC123', 'pagado', 5000, 'PASE_VIGENTE')],
    ['XYZ987', estanciaDePrueba('XYZ987', 'pendiente', 8000, 'COBRO_PENDIENTE')],
  ]);

  sites(): Observable<LaneSite[]> { return of([{ id: 1, nombre: 'Sede de demostración' }]); }
  lanes(siteId: number): Observable<LaneOption[]> { return of([{ id: 2, sede_id: siteId, nombre: 'Carril de salida 1', tipo: 'salida' }]); }

  lookup(plate: string, _siteId: number): Observable<ExitSession | null> {
    const session = this.sessions.get(plate.trim().toUpperCase());
    return of(session ? { ...session } : null);
  }

  registerExit(reading: EntryReading): Observable<ExitResult> {
    if (reading.confianza < 0.8) {
      return of({ evento_id: Date.now(), barrera: 'cerrada', motivo: 'LECTURA_MANUAL', placa: reading.placa, tipo_vehiculo: 'carro', lectura_manual: false, cobro: null });
    }
    return of(this.decidir(reading.placa.trim().toUpperCase(), Date.now(), false));
  }

  confirmManual(eventId: number, plate: string, _operatorId: number): Observable<ExitResult> {
    return of(this.decidir(plate.trim().toUpperCase(), eventId, true));
  }

  private decidir(plate: string, eventId: number, manual: boolean): ExitResult {
    const session = this.sessions.get(plate);
    const motivo = session?.salida.motivo ?? 'OK';
    const barrera = motivo === 'COBRO_PENDIENTE' ? 'cerrada' : 'abierta';
    if (barrera === 'abierta') this.sessions.delete(plate);
    const cobro = session?.cobro
      ? { id: session.cobro.id, valor: session.cobro.valor, estado: session.cobro.estado, franja: session.cobro.franja, tarifa_tipo_vehiculo: session.tipo_vehiculo }
      : null;
    return { evento_id: eventId, barrera, motivo, placa: plate, tipo_vehiculo: session?.tipo_vehiculo ?? 'carro', lectura_manual: manual, cobro };
  }
}

export class HttpExitService implements ExitService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  sites(): Observable<LaneSite[]> {
    return this.http.get<{ sedes: LaneSite[] }>(`${this.apiUrl}/dashboard/sedes`).pipe(map(response => response.sedes));
  }

  lanes(siteId: number): Observable<LaneOption[]> {
    const params = new HttpParams().set('sede_id', siteId).set('tipo', 'salida');
    return this.http.get<LaneOption[]>(`${this.apiUrl}/carriles`, { params });
  }

  lookup(plate: string, siteId: number): Observable<ExitSession | null> {
    const params = new HttpParams().set('placa', plate.trim().toUpperCase()).set('sede_id', siteId);
    return this.http.get<ExitSession>(`${this.apiUrl}/accesos/estancia`, { params }).pipe(
      // 404: la placa no tiene un ingreso activo en la sede.
      catchError(error => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error)),
    );
  }

  registerExit(reading: EntryReading): Observable<ExitResult> {
    return this.http.post<ExitResult>(`${this.apiUrl}/accesos/salida`, reading);
  }

  confirmManual(eventId: number, plate: string, operatorId: number): Observable<ExitResult> {
    return this.http.patch<ExitResult>(`${this.apiUrl}/eventos/${eventId}/placa`, { placa: plate, usuario_id: operatorId });
  }
}

export class HttpLaneService implements LaneService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  sites(): Observable<LaneSite[]> {
    return this.http.get<{ sedes: LaneSite[] }>(`${this.apiUrl}/dashboard/sedes`).pipe(map(response => response.sedes));
  }
  lanes(siteId: number): Observable<LaneOption[]> {
    const params = new HttpParams().set('sede_id', siteId).set('tipo', 'entrada');
    return this.http.get<LaneOption[]>(`${this.apiUrl}/carriles`, { params });
  }
  operators(): Observable<LaneOperator[]> {
    return this.http.get<LaneOperator[]>(`${this.apiUrl}/operadores`);
  }
  registerEntry(reading: EntryReading): Observable<EntryResult> {
    return this.http.post<EntryResult>(`${this.apiUrl}/accesos/ingreso`, reading);
  }
  confirmManual(eventId: number, plate: string, operatorId: number): Observable<EntryResult> {
    return this.http.patch<EntryResult>(`${this.apiUrl}/eventos/${eventId}/placa`, { placa: plate, usuario_id: operatorId });
  }
  latestEvent(lane: 'entrada' | 'salida'): Observable<EventoCarril> {
    return of({ id: '', tipo: lane, fecha: '', placa: '' });
  }
  barrierState(_lane: 'entrada' | 'salida'): Observable<EstadoBarrera> { // TODO: conectar con el estado del controlador de barrera.
    return of({ abierta: false });
  }
}
export class MockParkingCapacityService implements ParkingCapacityService {
  private readonly capacities = new Map<number, Cupo[]>([
    [1, [
      { tipo: 'carro', ocupados: 28, disponibles: 12, total: 40 },
      { tipo: 'moto', ocupados: 16, disponibles: 8, total: 24 },
      { tipo: 'bicicleta', ocupados: 3, disponibles: null, total: null },
    ]],
    [2, [
      { tipo: 'carro', ocupados: 40, disponibles: 25, total: 65 },
      { tipo: 'moto', ocupados: 18, disponibles: 12, total: 30 },
      { tipo: 'bicicleta', ocupados: 2, disponibles: 8, total: 10 },
    ]],
    [3, [
      { tipo: 'carro', ocupados: 37, disponibles: 0, total: 35 },
      { tipo: 'moto', ocupados: 17, disponibles: 3, total: 20 },
      { tipo: 'bicicleta', ocupados: 0, disponibles: null, total: null },
    ]],
  ]);

  sites(): Observable<LaneSite[]> {
    return of([
      { id: 1, nombre: 'Sede principal' },
      { id: 2, nombre: 'Sede norte' },
      { id: 3, nombre: 'Sede centro' },
    ]);
  }

  getCapacity(siteId: number): Observable<Cupo[]> {
    return of((this.capacities.get(siteId) ?? []).map(cupo => ({ ...cupo })));
  }

  updateCapacity(siteId: number, updates: readonly CapacityUpdate[]): Observable<Cupo[]> {
    const current = this.capacities.get(siteId);
    if (!current) return throwError(() => new Error('La sede seleccionada no existe.'));
    const next = current.map(cupo => {
      const update = updates.find(item => item.tipo === cupo.tipo);
      if (!update) return { ...cupo };
      return {
        ...cupo,
        total: update.total,
        disponibles: Math.max(0, update.total - (cupo.ocupados ?? 0)),
      };
    });
    this.capacities.set(siteId, next);
    return of(next.map(cupo => ({ ...cupo })));
  }

  private laneRows: LaneOption[] = [
    { id: 1, sede_id: 1, nombre: 'Entrada 1', tipo: 'entrada' },
    { id: 2, sede_id: 1, nombre: 'Salida 1', tipo: 'salida' },
  ];

  lanes(siteId: number): Observable<LaneOption[]> {
    return of(this.laneRows.filter(lane => lane.sede_id === siteId).map(lane => ({ ...lane })));
  }

  createLane(lane: NuevoCarril): Observable<LaneOption> {
    const nombre = lane.nombre.trim();
    if (this.laneRows.some(item => item.sede_id === lane.sede_id && item.nombre.toLowerCase() === nombre.toLowerCase())) {
      return throwError(() => new Error(`Ya existe un carril llamado "${nombre}" en esta sede.`));
    }
    const created: LaneOption = { id: Date.now(), sede_id: lane.sede_id, nombre, tipo: lane.tipo };
    this.laneRows = [...this.laneRows, created];
    return of({ ...created });
  }
}
export class HttpParkingCapacityService implements ParkingCapacityService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  sites(): Observable<LaneSite[]> {
    return this.http.get<{ sedes: LaneSite[] }>(`${this.apiUrl}/dashboard/sedes`).pipe(map(response => response.sedes));
  }

  getCapacity(siteId: number): Observable<Cupo[]> {
    return this.http.get<{ cupos: Array<{ tipo_vehiculo: string; total: number | null; ocupados: number; disponibles: number | null }> }>(`${this.apiUrl}/sedes/${siteId}/cupos`)
      .pipe(map(response => response.cupos.map(cupo => ({ tipo: cupo.tipo_vehiculo, total: cupo.total, ocupados: cupo.ocupados, disponibles: cupo.disponibles }))));
  }

  updateCapacity(siteId: number, updates: readonly CapacityUpdate[]): Observable<Cupo[]> {
    return this.http.put<{ cupos: Array<{ tipo_vehiculo: string; total: number | null; ocupados: number; disponibles: number | null }> }>(
      `${this.apiUrl}/sedes/${siteId}/cupos`,
      { cupos: updates.map(update => ({ tipo_vehiculo: update.tipo, total: update.total })) },
    ).pipe(map(response => response.cupos.map(cupo => ({ tipo: cupo.tipo_vehiculo, total: cupo.total, ocupados: cupo.ocupados, disponibles: cupo.disponibles }))));
  }

  lanes(siteId: number): Observable<LaneOption[]> {
    return this.http.get<LaneOption[]>(`${this.apiUrl}/carriles`, { params: new HttpParams().set('sede_id', siteId) });
  }

  createLane(lane: NuevoCarril): Observable<LaneOption> {
    return this.http.post<LaneOption>(`${this.apiUrl}/carriles`, { ...lane, nombre: lane.nombre.trim() });
  }
}
export class MockPaymentService implements PaymentService {
  private readonly charges = new Map<string, Cobro>([
    ['ABC123', { id: 1042, placa: 'ABC123', estado: 'pendiente', tarifaAplicada: 'diurna', valor: 5000, diaOperativo: '2026-11-29', tipoVehiculo: 'carro', sede: 'Sede principal' }],
    ['XYZ987', { id: 1043, placa: 'XYZ987', estado: 'pendiente', tarifaAplicada: 'nocturna', valor: 8000, diaOperativo: '2026-11-29', tipoVehiculo: 'carro', sede: 'Sede norte' }],
  ]);
  private readonly paymentsByReference = new Map<string, PaymentResult>();

  pendingCharge(plate: string): Observable<Cobro | null> {
    const charge = this.charges.get(plate.trim().toUpperCase());
    return of(charge?.estado === 'pendiente' ? { ...charge } : null);
  }

  registerPayment(chargeId: string | number, _userId: number, reference: string): Observable<PaymentResult> {
    const existing = this.paymentsByReference.get(reference);
    if (existing) return of(existing);
    const charge = [...this.charges.values()].find(item => String(item.id) === String(chargeId));
    if (!charge || charge.estado !== 'pendiente') return throwError(() => new Error('El cobro ya no está pendiente o no existe.'));
    const until = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const result: PaymentResult = {
      pago_id: Date.now(), cobro_id: charge.id, estado_cobro: 'pagado', pase_vigente_hasta: until,
      medio: 'efectivo', referencia: reference,
    };
    this.charges.set(charge.placa, { ...charge, estado: 'pagado' });
    this.paymentsByReference.set(reference, result);
    return of(result);
  }
}
export class HttpPaymentService implements PaymentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  pendingCharge(plate: string): Observable<Cobro | null> {
    const params = new HttpParams().set('placa', plate.trim().toUpperCase()).set('estado', 'pendiente').set('per_page', 1);
    return forkJoin({
      respuesta: this.http.get<{ data: CobroApi[] }>(`${this.apiUrl}/cobros`, { params }),
      sedes: nombresDeSedes(this.http, this.apiUrl),
    }).pipe(map(({ respuesta, sedes }) => {
      const charge = respuesta.data[0];
      return charge ? aRegistroCobro(charge, sedes) : null;
    }));
  }

  registerPayment(chargeId: string | number, userId: number, reference: string): Observable<PaymentResult> {
    return this.http.post<Omit<PaymentResult, 'medio' | 'referencia'>>(`${this.apiUrl}/cobros/${chargeId}/pagos`, {
      medio: 'efectivo', referencia: reference, usuario_id: userId,
    }).pipe(map(response => ({ ...response, medio: 'efectivo' as const, referencia: reference })));
  }
}

export class MockTarifaService implements TarifaService {
  private readonly rates = new Map<number, TarifaConfigurada[]>([
    [1, [
      { id: 1, sede_id: 1, tipo_vehiculo: 'carro', franja: 'diurna', valor: 5000 },
      { id: 2, sede_id: 1, tipo_vehiculo: 'carro', franja: 'nocturna', valor: 4000 },
      { id: 3, sede_id: 1, tipo_vehiculo: 'moto', franja: 'diurna', valor: 2500 },
      { id: 4, sede_id: 1, tipo_vehiculo: 'moto', franja: 'nocturna', valor: 2000 },
    ]],
  ]);
  private scheduleRows: HorarioFranja[] = [
    { id: 1, nombre: 'diurna', hora_inicio: '06:00', hora_fin: '18:00' },
    { id: 2, nombre: 'nocturna', hora_inicio: '18:00', hora_fin: '06:00' },
  ];

  vehicleTypes(): Observable<string[]> { return of(['carro', 'moto']); }

  list(siteId: number): Observable<TarifaConfigurada[]> { return of((this.rates.get(siteId) ?? []).map(rate => ({ ...rate }))); }

  create(tarifa: NuevaTarifa): Observable<TarifaConfigurada> {
    const rows = this.rates.get(tarifa.sede_id) ?? [];
    if (rows.some(rate => rate.tipo_vehiculo === tarifa.tipo_vehiculo && rate.franja === tarifa.franja)) {
      return throwError(() => new Error('Ya existe una tarifa para este tipo de vehículo y franja.'));
    }
    const counterpart = rows.find(rate => rate.tipo_vehiculo === tarifa.tipo_vehiculo && rate.franja !== tarifa.franja);
    if (counterpart && !cumpleReglaTarifaNocturna(tarifa.franja, tarifa.valor, counterpart.valor)) {
      return throwError(() => new Error('La tarifa nocturna debe ser menor que la diurna.'));
    }
    const created = { ...tarifa, id: Date.now() };
    this.rates.set(tarifa.sede_id, [...rows, created]);
    return of({ ...created });
  }

  update(id: number, valor: number): Observable<TarifaConfigurada> {
    const rows = [...this.rates.values()].flat();
    const selected = rows.find(rate => rate.id === id);
    if (!selected) return throwError(() => new Error('No se encontró la tarifa.'));
    const counterpart = rows.find(rate => rate.sede_id === selected.sede_id && rate.tipo_vehiculo === selected.tipo_vehiculo && rate.franja !== selected.franja);
    if (counterpart && !cumpleReglaTarifaNocturna(selected.franja, valor, counterpart.valor)) {
      return throwError(() => new Error('La tarifa nocturna debe ser menor que la diurna.'));
    }
    const updated = { ...selected, valor };
    this.rates.set(selected.sede_id, this.rates.get(selected.sede_id)!.map(rate => rate.id === id ? updated : rate));
    return of({ ...updated });
  }

  schedules(): Observable<HorarioFranja[]> { return of(this.scheduleRows.map(row => ({ ...row }))); }

  updateSchedule(id: number, start: string, end: string): Observable<HorarioFranja[]> {
    const selected = this.scheduleRows.find(row => row.id === id);
    if (!selected || start === end) return throwError(() => new Error('El horario debe tener una duración válida.'));
    const day = selected.nombre === 'diurna'
      ? { ...selected, hora_inicio: start, hora_fin: end }
      : { ...this.scheduleRows.find(row => row.nombre === 'diurna')!, hora_inicio: end, hora_fin: start };
    if (day.hora_inicio >= day.hora_fin) return throwError(() => new Error('La franja diurna no puede cruzar la medianoche.'));
    const updated = this.scheduleRows.map(row => row.id === id
      ? { ...row, hora_inicio: start, hora_fin: end }
      : { ...row, hora_inicio: end, hora_fin: start });
    this.scheduleRows = updated;
    return of(updated.map(row => ({ ...row })));
  }
}

export class HttpTarifaService implements TarifaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  vehicleTypes(): Observable<string[]> {
    return this.http.get<{ data: Array<{ id: number; nombre: string }> }>(`${this.apiUrl}/tipos-vehiculo`)
      .pipe(map(response => response.data.map(tipo => tipo.nombre)));
  }

  list(siteId: number): Observable<TarifaConfigurada[]> {
    const params = new HttpParams().set('page', 1).set('per_page', 100);
    return this.http.get<{ data: TarifaConfigurada[] }>(`${this.apiUrl}/tarifas`, { params })
      .pipe(map(response => response.data.filter(rate => rate.sede_id === siteId)));
  }

  create(tarifa: NuevaTarifa): Observable<TarifaConfigurada> {
    return this.http.post<TarifaConfigurada | { data: TarifaConfigurada }>(`${this.apiUrl}/tarifas`, tarifa)
      .pipe(map(response => 'data' in response ? response.data : response));
  }

  update(id: number, valor: number): Observable<TarifaConfigurada> {
    return this.http.put<TarifaConfigurada | { data: TarifaConfigurada }>(`${this.apiUrl}/tarifas/${id}`, { valor })
      .pipe(map(response => 'data' in response ? response.data : response));
  }

  schedules(): Observable<HorarioFranja[]> {
    return this.http.get<{ data: HorarioFranja[] }>(`${this.apiUrl}/franjas`).pipe(map(response => response.data));
  }

  updateSchedule(id: number, start: string, end: string): Observable<HorarioFranja[]> {
    return this.http.put<{ data: HorarioFranja[] }>(`${this.apiUrl}/franjas/${id}`, { hora_inicio: start, hora_fin: end })
      .pipe(map(response => response.data));
  }
}

export class MockEventsAndChargesService implements EventsAndChargesService {
  private readonly eventRows: EventLogEntry[] = [
    { id: 501, sede_id: 1, carril_id: 1, placa: 'ABC123', tipo: 'ingreso', tipo_vehiculo: 'carro', fecha_hora: '2026-11-29T08:05:00-05:00', confianza: 0.98, lectura_manual: false, usuario_id: 1, motivo: 'OK', barrera: 'abierta' },
    { id: 502, sede_id: 1, carril_id: 2, placa: 'XYZ12A', tipo: 'ingreso', tipo_vehiculo: 'moto', fecha_hora: '2026-11-29T08:37:00-05:00', confianza: 0.54, lectura_manual: true, usuario_id: 1, motivo: 'OK', barrera: 'abierta' },
    { id: 503, sede_id: 1, carril_id: 3, placa: 'DEF456', tipo: 'salida', tipo_vehiculo: 'carro', fecha_hora: '2026-11-29T09:12:00-05:00', confianza: 0.96, lectura_manual: false, usuario_id: 1, motivo: 'OK', barrera: 'abierta' },
    { id: 504, sede_id: 1, carril_id: 1, placa: 'JKL789', tipo: 'ingreso', tipo_vehiculo: 'carro', fecha_hora: '2026-11-28T22:48:00-05:00', confianza: 0.72, lectura_manual: false, usuario_id: null, motivo: 'LECTURA_MANUAL', barrera: 'cerrada' },
    { id: 505, sede_id: 1, carril_id: 3, placa: 'MNO234', tipo: 'salida', tipo_vehiculo: 'carro', fecha_hora: '2026-11-28T20:31:00-05:00', confianza: 0.99, lectura_manual: false, usuario_id: 1, motivo: 'OK', barrera: 'abierta' },
  ];
  private chargeRows: ChargeLogEntry[] = [
    { id: 801, sede_id: 1, placa: 'ABC123', diaOperativo: '2026-11-29', estado: 'pendiente', valor: 5000, tarifaAplicada: 'diurna', evento_ingreso_id: 501, tarifa: { id: 1, tipo_vehiculo: 'carro', franja: 'diurna' }, sede: 'Sede principal' },
    { id: 802, sede_id: 1, placa: 'DEF456', diaOperativo: '2026-11-29', estado: 'pagado', valor: 7000, tarifaAplicada: 'nocturna', evento_ingreso_id: 498, tarifa: { id: 2, tipo_vehiculo: 'carro', franja: 'nocturna' }, sede: 'Sede principal' },
    { id: 803, sede_id: 1, placa: 'GHI321', diaOperativo: '2026-11-28', estado: 'vencido', valor: 9000, tarifaAplicada: 'diurna', evento_ingreso_id: 477, tarifa: { id: 3, tipo_vehiculo: 'moto', franja: 'diurna' }, sede: 'Sede principal' },
    { id: 804, sede_id: 1, placa: 'MNO234', diaOperativo: '2026-11-28', estado: 'anulado', valor: 0, tarifaAplicada: 'nocturna', evento_ingreso_id: 466, tarifa: { id: 4, tipo_vehiculo: 'carro', franja: 'nocturna' }, sede: 'Sede principal',
      anulacion: { motivo: 'Lectura duplicada de la cámara', fecha_hora: '2026-11-28T21:10:00-05:00', usuario: { id: 1, nombre: 'Administrador de demostración' } } },
  ];

  events(filters: EventFilters): Observable<EventLogEntry[]> {
    const plate = filters.placa?.trim().toUpperCase();
    return of(this.eventRows.filter(row => (!plate || row.placa === plate)
      && (!filters.fecha || row.fecha_hora.startsWith(filters.fecha))
      && (!filters.tipo || row.tipo === filters.tipo)));
  }

  charges(filters: ChargeFilters): Observable<ChargeLogEntry[]> {
    const plate = filters.placa?.trim().toUpperCase();
    return of(this.chargeRows.filter(row => (!plate || row.placa === plate)
      && (!filters.fecha || row.diaOperativo === filters.fecha)
      && (!filters.estado || row.estado === filters.estado)).map(row => ({ ...row, tarifa: { ...row.tarifa } })));
  }

  cancelCharge(id: number, motivo: string): Observable<ChargeLogEntry> {
    const charge = this.chargeRows.find(row => row.id === id);
    if (!charge) return throwError(() => new Error('No se encontró el cobro.'));
    if (charge.estado === 'anulado') return of({ ...charge, tarifa: { ...charge.tarifa } });
    if (charge.estado !== 'pendiente') return throwError(() => new Error('Solo se pueden anular cobros pendientes.'));
    const updated: ChargeLogEntry = {
      ...charge,
      estado: 'anulado',
      anulacion: { motivo: motivo.trim(), fecha_hora: new Date().toISOString(), usuario: { id: 1, nombre: 'Administrador de demostración' } },
    };
    this.chargeRows = this.chargeRows.map(row => row.id === id ? updated : row);
    return of({ ...updated, tarifa: { ...updated.tarifa } });
  }
}

export class HttpEventsAndChargesService implements EventsAndChargesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  events(filters: EventFilters): Observable<EventLogEntry[]> {
    let params = new HttpParams().set('per_page', 100);
    if (filters.placa) params = params.set('placa', filters.placa.trim().toUpperCase());
    if (filters.fecha) params = params.set('fecha', filters.fecha);
    if (filters.tipo) params = params.set('tipo', filters.tipo);
    return this.http.get<{ data: EventLogEntry[] }>(`${this.apiUrl}/eventos`, { params }).pipe(map(response => response.data));
  }

  charges(filters: ChargeFilters): Observable<ChargeLogEntry[]> {
    let params = new HttpParams().set('per_page', 100);
    if (filters.placa) params = params.set('placa', filters.placa.trim().toUpperCase());
    if (filters.fecha) params = params.set('fecha', filters.fecha);
    if (filters.estado) params = params.set('estado', filters.estado);
    return forkJoin({
      respuesta: this.http.get<{ data: CobroApi[] }>(`${this.apiUrl}/cobros`, { params }),
      sedes: nombresDeSedes(this.http, this.apiUrl),
    }).pipe(map(({ respuesta, sedes }) => respuesta.data.map(row => aRegistroCobro(row, sedes))));
  }

  cancelCharge(id: number, motivo: string): Observable<ChargeLogEntry> {
    return forkJoin({
      respuesta: this.http.patch<{ data: CobroApi }>(`${this.apiUrl}/cobros/${id}/anular`, { motivo: motivo.trim() }),
      sedes: nombresDeSedes(this.http, this.apiUrl),
    }).pipe(map(({ respuesta, sedes }) => aRegistroCobro(respuesta.data, sedes)));
  }
}

export class MockUsersService implements UsersService {
  private users: UsuarioGestion[] = [
    { id: 1, nombre: 'Administradora Demo', email: 'admin@demo.com', rol: 'administrador', activo: true },
    { id: 2, nombre: 'Camila Torres', email: 'camila@placasegura.test', rol: 'operador', activo: true },
    { id: 3, nombre: 'Andrés Rojas', email: 'andres@placasegura.test', rol: 'operador', activo: false },
  ];

  list(): Observable<UsuarioGestion[]> { return of(this.users.map(user => ({ ...user }))); }

  create(user: NuevoUsuario): Observable<UsuarioGestion> {
    if (this.users.some(item => item.email.toLowerCase() === user.email.trim().toLowerCase())) {
      return throwError(() => new Error('Ya existe un usuario con ese correo.'));
    }
    const created: UsuarioGestion = {
      id: Date.now(), nombre: user.nombre.trim(), email: user.email.trim().toLowerCase(), rol: user.rol, activo: true,
    };
    this.users = [created, ...this.users];
    return of({ ...created });
  }

  update(id: string | number, changes: CambiosUsuario): Observable<UsuarioGestion> {
    const user = this.users.find(item => String(item.id) === String(id));
    if (!user) return throwError(() => new Error('No se encontró el usuario.'));
    if (changes.email && this.users.some(item => item.id !== user.id && item.email.toLowerCase() === changes.email!.trim().toLowerCase())) {
      return throwError(() => new Error('Ya existe un usuario con ese correo.'));
    }
    const updated: UsuarioGestion = {
      ...user,
      ...(changes.nombre ? { nombre: changes.nombre.trim() } : {}),
      ...(changes.email ? { email: changes.email.trim().toLowerCase() } : {}),
      ...(changes.rol ? { rol: changes.rol } : {}),
      ...(changes.activo !== undefined ? { activo: changes.activo } : {}),
    };
    this.users = this.users.map(item => item.id === user.id ? updated : item);
    return of({ ...updated });
  }
}

export class HttpUsersService implements UsersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(): Observable<UsuarioGestion[]> {
    const params = new HttpParams().set('page', 1).set('per_page', 100);
    return this.http.get<{ data: UsuarioGestion[] }>(`${this.apiUrl}/usuarios`, { params }).pipe(map(response => response.data));
  }

  create(user: NuevoUsuario): Observable<UsuarioGestion> {
    return this.http.post<UsuarioGestion | { data: UsuarioGestion }>(`${this.apiUrl}/usuarios`, user)
      .pipe(map(response => 'data' in response ? response.data : response));
  }

  update(id: string | number, changes: CambiosUsuario): Observable<UsuarioGestion> {
    return this.http.put<UsuarioGestion | { data: UsuarioGestion }>(`${this.apiUrl}/usuarios/${id}`, changes)
      .pipe(map(response => 'data' in response ? response.data : response));
  }
}

export class MockSystemConfigurationService implements SystemConfigurationService {
  private configuration: SystemConfiguration = {
    umbral_confianza: 0.8,
    hora_inicio_dia_operativo: '06:00',
    umbral_alerta_capacidad: 90,
  };

  get(): Observable<SystemConfiguration> { return of({ ...this.configuration }); }
  update(changes: CambiosConfiguracion): Observable<SystemConfiguration> {
    this.configuration = { ...this.configuration, ...changes };
    return of({ ...this.configuration });
  }
}

export class HttpSystemConfigurationService implements SystemConfigurationService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/configuracion`;

  get(): Observable<SystemConfiguration> {
    return this.http.get<SystemConfiguration>(this.endpoint);
  }

  update(changes: CambiosConfiguracion): Observable<SystemConfiguration> {
    return this.http.put<SystemConfiguration>(this.endpoint, {
      umbral_confianza: changes.umbral_confianza,
      umbral_alerta_capacidad: changes.umbral_alerta_capacidad,
    });
  }
}

export const MOCK_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: MockAuthService },
  { provide: LANE_SERVICE, useClass: MockLaneService },
  { provide: ENTRY_LANE_SERVICE, useClass: MockLaneService },
  { provide: EXIT_SERVICE, useClass: MockExitService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: MockParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: MockPaymentService },
  { provide: TARIFF_SERVICE, useClass: MockTarifaService },
  { provide: EVENTS_AND_CHARGES_SERVICE, useClass: MockEventsAndChargesService },
  { provide: USERS_SERVICE, useClass: MockUsersService },
  { provide: SYSTEM_CONFIGURATION_SERVICE, useClass: MockSystemConfigurationService },
];
export const HTTP_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: HttpAuthService },
  { provide: LANE_SERVICE, useClass: HttpLaneService },
  { provide: ENTRY_LANE_SERVICE, useClass: HttpLaneService },
  { provide: EXIT_SERVICE, useClass: HttpExitService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: HttpParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: HttpPaymentService },
  { provide: TARIFF_SERVICE, useClass: HttpTarifaService },
  { provide: EVENTS_AND_CHARGES_SERVICE, useClass: HttpEventsAndChargesService },
  { provide: USERS_SERVICE, useClass: HttpUsersService },
  { provide: SYSTEM_CONFIGURATION_SERVICE, useClass: HttpSystemConfigurationService },
];
