import { HttpClient } from '@angular/common/http';
import { InjectionToken, Provider, inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cobro, Cupo, EstadoBarrera, EventoCarril, Usuario } from '../models/parking.models';

export interface AuthCredentials { readonly email: string; readonly password: string; }
export interface AuthService {
  currentUser(): Observable<Usuario | null>;
  signIn(credentials: AuthCredentials): Observable<Usuario | null>;
  signOut(): Observable<void>;
}
export interface LaneService {
  latestEvent(lane: 'entrada' | 'salida'): Observable<EventoCarril>;
  barrierState(lane: 'entrada' | 'salida'): Observable<EstadoBarrera>;
}
export interface ParkingCapacityService { getCapacity(): Observable<Cupo[]>; }
export interface PaymentService { pendingCharge(plate: string): Observable<Cobro | null>; }

export const AUTH_SERVICE = new InjectionToken<AuthService>('AUTH_SERVICE');
export const LANE_SERVICE = new InjectionToken<LaneService>('LANE_SERVICE');
export const PARKING_CAPACITY_SERVICE = new InjectionToken<ParkingCapacityService>('PARKING_CAPACITY_SERVICE');
export const PAYMENT_SERVICE = new InjectionToken<PaymentService>('PAYMENT_SERVICE');

export class MockAuthService implements AuthService {
  private readonly user = new BehaviorSubject<Usuario | null>(null);
  currentUser(): Observable<Usuario | null> { return this.user.asObservable(); }
  signIn(_credentials: AuthCredentials): Observable<Usuario | null> { return of(null); }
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
export class HttpLaneService implements LaneService {
  latestEvent(lane: 'entrada' | 'salida'): Observable<EventoCarril> { return of({ id: '', tipo: lane, fecha: '', placa: '' }); }
  barrierState(_lane: 'entrada' | 'salida'): Observable<EstadoBarrera> { return of({ abierta: false }); }
}
export class MockParkingCapacityService implements ParkingCapacityService {
  getCapacity(): Observable<Cupo[]> { return of([{ tipo: 'carro', disponibles: 12, total: 40 }, { tipo: 'moto', disponibles: 8, total: 24 }]); }
}
export class HttpParkingCapacityService implements ParkingCapacityService {
  getCapacity(): Observable<Cupo[]> { return of([]); }
}
export class MockPaymentService implements PaymentService {
  pendingCharge(plate: string): Observable<Cobro> { return of({ id: 'demo-charge-1', placa: plate, estado: 'pendiente', tarifaAplicada: 'diurna', valor: 5000 }); }
}
export class HttpPaymentService implements PaymentService {
  pendingCharge(_plate: string): Observable<Cobro | null> { return of(null); }
}

export const MOCK_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: MockAuthService },
  { provide: LANE_SERVICE, useClass: MockLaneService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: MockParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: MockPaymentService },
];
export const HTTP_BACKEND_PROVIDERS: Provider[] = [
  { provide: AUTH_SERVICE, useClass: HttpAuthService },
  { provide: LANE_SERVICE, useClass: HttpLaneService },
  { provide: PARKING_CAPACITY_SERVICE, useClass: HttpParkingCapacityService },
  { provide: PAYMENT_SERVICE, useClass: HttpPaymentService },
];
