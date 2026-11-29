import { HttpClient, HttpParams } from '@angular/common/http';
import { InjectionToken, Provider, inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { AppliedRate, Cobro, Cupo, EstadoBarrera, EventoCarril, Usuario } from '../models/parking.models';
import { environment } from '../../../environments/environment';

export interface LaneSite { readonly id: number; readonly nombre: string; }
export interface LaneOption { readonly id: number; readonly sede_id: number; readonly nombre: string; readonly tipo: 'entrada'; }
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
export interface ExitSession {
  readonly placa: string;
  readonly tipo_vehiculo: string;
  readonly ingreso_fecha_hora: string;
  readonly tiempo_estacionado: string;
  readonly valor: number;
  readonly estado_cobro: 'pendiente' | 'pagado' | 'vencido' | 'anulado';
  readonly sede: string;
  readonly carril: string;
}
export interface ExitResult {
  readonly evento_id: number;
  readonly placa: string;
  readonly fecha_hora: string;
  readonly barrera: 'abierta';
}
export interface ExitService {
  lookup(plate: string): Observable<ExitSession | null>;
  registerExit(plate: string): Observable<ExitResult>;
}

export interface AuthCredentials { readonly email: string; readonly password: string; }
export interface AuthService {
  currentUser(): Observable<Usuario | null>;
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
export interface ParkingCapacityService {
  sites(): Observable<LaneSite[]>;
  getCapacity(siteId: number): Observable<Cupo[]>;
  updateCapacity(siteId: number, updates: readonly CapacityUpdate[]): Observable<Cupo[]>;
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
export interface TarifaService {
  list(siteId: number): Observable<TarifaConfigurada[]>;
  create(tarifa: NuevaTarifa): Observable<TarifaConfigurada>;
  update(id: number, valor: number): Observable<TarifaConfigurada>;
  schedules(): Observable<HorarioFranja[]>;
  updateSchedule(id: number, start: string, end: string): Observable<HorarioFranja[]>;
}

export const AUTH_SERVICE = new InjectionToken<AuthService>('AUTH_SERVICE');
export const LANE_SERVICE = new InjectionToken<LaneService>('LANE_SERVICE');
export const ENTRY_LANE_SERVICE = new InjectionToken<LaneService>('ENTRY_LANE_SERVICE');
export const EXIT_SERVICE = new InjectionToken<ExitService>('EXIT_SERVICE');
export const PARKING_CAPACITY_SERVICE = new InjectionToken<ParkingCapacityService>('PARKING_CAPACITY_SERVICE');
export const PAYMENT_SERVICE = new InjectionToken<PaymentService>('PAYMENT_SERVICE');
export const TARIFF_SERVICE = new InjectionToken<TarifaService>('TARIFF_SERVICE');

export class MockAuthService implements AuthService {
  private readonly user = new BehaviorSubject<Usuario | null>(null);
  currentUser(): Observable<Usuario | null> { return this.user.asObservable(); }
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
export class MockExitService implements ExitService {
  lookup(plate: string): Observable<ExitSession | null> {
    const normalized = plate.trim().toUpperCase();
    if (normalized === 'ABC123') return of({
      placa: normalized, tipo_vehiculo: 'Automóvil', ingreso_fecha_hora: '28 nov 2026, 7:05 a. m.',
      tiempo_estacionado: '1 h 15 min', valor: 5000, estado_cobro: 'pagado',
      sede: 'Sede de demostración', carril: 'Carril de entrada 1',
    });
    if (normalized === 'XYZ987') return of({
      placa: normalized, tipo_vehiculo: 'Automóvil', ingreso_fecha_hora: '28 nov 2026, 6:40 a. m.',
      tiempo_estacionado: '1 h 40 min', valor: 8000, estado_cobro: 'pendiente',
      sede: 'Sede de demostración', carril: 'Carril de entrada 1',
    });
    return of(null);
  }

  registerExit(plate: string): Observable<ExitResult> {
    return of({ evento_id: Date.now(), placa: plate.trim().toUpperCase(), fecha_hora: new Date().toISOString(), barrera: 'abierta' });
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
    return this.http.get<{ data: Array<{ id: number; placa: string; estado: Cobro['estado']; valor: number; dia_operativo: string; sede_id: number; tarifa: { franja: AppliedRate; tipo_vehiculo: string } }> }>(`${this.apiUrl}/cobros`, { params })
      .pipe(map(response => {
        const charge = response.data[0];
        return charge ? {
          id: charge.id, placa: charge.placa, estado: charge.estado, valor: charge.valor,
          diaOperativo: charge.dia_operativo, tipoVehiculo: charge.tarifa.tipo_vehiculo,
          tarifaAplicada: charge.tarifa.franja, sede: `Sede #${charge.sede_id}`,
        } : null;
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
      { id: 2, sede_id: 1, tipo_vehiculo: 'carro', franja: 'nocturna', valor: 7000 },
      { id: 3, sede_id: 1, tipo_vehiculo: 'moto', franja: 'diurna', valor: 2500 },
      { id: 4, sede_id: 1, tipo_vehiculo: 'moto', franja: 'nocturna', valor: 3500 },
    ]],
  ]);
  private scheduleRows: HorarioFranja[] = [
    { id: 1, nombre: 'diurna', hora_inicio: '06:00', hora_fin: '18:00' },
    { id: 2, nombre: 'nocturna', hora_inicio: '18:00', hora_fin: '06:00' },
  ];

  list(siteId: number): Observable<TarifaConfigurada[]> { return of((this.rates.get(siteId) ?? []).map(rate => ({ ...rate }))); }

  create(tarifa: NuevaTarifa): Observable<TarifaConfigurada> {
    const rows = this.rates.get(tarifa.sede_id) ?? [];
    if (rows.some(rate => rate.tipo_vehiculo === tarifa.tipo_vehiculo && rate.franja === tarifa.franja)) {
      return throwError(() => new Error('Ya existe una tarifa para este tipo de vehículo y franja.'));
    }
    const day = rows.find(rate => rate.tipo_vehiculo === tarifa.tipo_vehiculo && rate.franja === 'diurna');
    if (tarifa.franja === 'nocturna' && day && tarifa.valor < day.valor) {
      return throwError(() => new Error('La tarifa nocturna no puede ser menor que la diurna.'));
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
    if ((selected.franja === 'diurna' && counterpart && counterpart.valor < valor) || (selected.franja === 'nocturna' && counterpart && valor < counterpart.valor)) {
      return throwError(() => new Error('La tarifa nocturna debe ser igual o superior a la diurna.'));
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

export const MOCK_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: MockAuthService },
  { provide: LANE_SERVICE, useClass: MockLaneService },
  { provide: ENTRY_LANE_SERVICE, useClass: MockLaneService },
  { provide: EXIT_SERVICE, useClass: MockExitService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: MockParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: MockPaymentService },
  { provide: TARIFF_SERVICE, useClass: MockTarifaService },
];
export const HTTP_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: HttpAuthService },
  { provide: LANE_SERVICE, useClass: HttpLaneService },
  { provide: ENTRY_LANE_SERVICE, useClass: HttpLaneService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: HttpParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: HttpPaymentService },
  { provide: TARIFF_SERVICE, useClass: HttpTarifaService },
];
