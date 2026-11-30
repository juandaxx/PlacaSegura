import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Cobro, Usuario } from '../models/parking.models';
import {
  ChargeLogEntry, ExitSession, HttpAuthService, HttpEventsAndChargesService, HttpExitService, HttpParkingCapacityService, HttpPaymentService,
  HttpSystemConfigurationService, HttpTarifaService, HttpUsersService, LaneOption,
  SystemConfiguration, UsuarioGestion, cumpleReglaTarifaNocturna,
} from './parking.services';

const COBRO_API = {
  id: 9, sede_id: 2, placa: 'ABC123', dia_operativo: '2026-11-29', valor: 5000, estado: 'pendiente', evento_ingreso_id: 31,
  tarifa: { id: 4, tipo_vehiculo: 'carro', franja: 'diurna' },
};
const SEDES = { sedes: [{ id: 2, nombre: 'Sede norte' }], hoy_operativo: '2026-11-29' };

describe('Servicios HTTP de cobros', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('al anular envía el motivo y devuelve el cobro con su registro de anulación', () => {
    const service = TestBed.runInInjectionContext(() => new HttpEventsAndChargesService());
    let resultado: ChargeLogEntry | undefined;
    const anulacion = { motivo: 'Cortesía de gerencia', fecha_hora: '2026-11-29T10:30:00-05:00', usuario: { id: 1, nombre: 'Administrador de prueba' } };

    service.cancelCharge(9, '  Cortesía de gerencia  ').subscribe(cobro => resultado = cobro);
    const anular = http.expectOne(request => request.url.endsWith('/cobros/9/anular'));
    expect(anular.request.method).toBe('PATCH');
    expect(anular.request.body).toEqual({ motivo: 'Cortesía de gerencia' });
    anular.flush({ data: { ...COBRO_API, estado: 'anulado', anulacion } });
    http.expectOne(request => request.url.endsWith('/dashboard/sedes')).flush(SEDES);

    expect(resultado).toMatchObject({
      id: 9, estado: 'anulado', diaOperativo: '2026-11-29', tarifaAplicada: 'diurna', tipoVehiculo: 'carro', sede: 'Sede norte', anulacion,
    });
  });

  it('lista cobros con los filtros y usa el id de la sede si el catálogo falla', () => {
    const service = TestBed.runInInjectionContext(() => new HttpEventsAndChargesService());
    let resultado: ChargeLogEntry[] = [];

    service.charges({ placa: ' abc123 ', estado: 'pendiente' }).subscribe(rows => resultado = rows);
    const listado = http.expectOne(request => request.url.endsWith('/cobros'));
    expect(listado.request.params.get('placa')).toBe('ABC123');
    expect(listado.request.params.get('estado')).toBe('pendiente');
    listado.flush({ data: [COBRO_API] });
    http.expectOne(request => request.url.endsWith('/dashboard/sedes')).flush({}, { status: 500, statusText: 'Error' });

    expect(resultado[0]).toMatchObject({ diaOperativo: '2026-11-29', sede: 'Sede #2' });
  });

  it('busca el cobro pendiente de la placa con el nombre de su sede', () => {
    const service = TestBed.runInInjectionContext(() => new HttpPaymentService());
    let resultado: Cobro | null | undefined;

    service.pendingCharge('abc123').subscribe(cobro => resultado = cobro);
    const consulta = http.expectOne(request => request.url.endsWith('/cobros'));
    expect(consulta.request.params.get('placa')).toBe('ABC123');
    expect(consulta.request.params.get('estado')).toBe('pendiente');
    consulta.flush({ data: [COBRO_API] });
    http.expectOne(request => request.url.endsWith('/dashboard/sedes')).flush(SEDES);

    expect(resultado).toMatchObject({ id: 9, valor: 5000, tarifaAplicada: 'diurna', sede: 'Sede norte' });
  });
});

describe('Servicios HTTP de usuarios y configuración', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('guarda solo los valores editables de la configuración', () => {
    const service = TestBed.runInInjectionContext(() => new HttpSystemConfigurationService());
    const actual: SystemConfiguration = { umbral_confianza: 0.85, hora_inicio_dia_operativo: '06:00', umbral_alerta_capacidad: 90 };
    let resultado: SystemConfiguration | undefined;

    service.update(actual).subscribe(configuracion => resultado = configuracion);
    const guardar = http.expectOne(request => request.url.endsWith('/configuracion'));
    expect(guardar.request.method).toBe('PUT');
    expect(guardar.request.body).toEqual({ umbral_confianza: 0.85, umbral_alerta_capacidad: 90 });
    guardar.flush(actual);

    expect(resultado).toEqual(actual);
  });

  it('desenvuelve el usuario editado de la respuesta "data"', () => {
    const service = TestBed.runInInjectionContext(() => new HttpUsersService());
    let resultado: UsuarioGestion | undefined;

    service.update(7, { activo: false }).subscribe(usuario => resultado = usuario);
    const editar = http.expectOne(request => request.url.endsWith('/usuarios/7'));
    expect(editar.request.method).toBe('PUT');
    expect(editar.request.body).toEqual({ activo: false });
    editar.flush({ data: { id: 7, nombre: 'Ana', email: 'ana@placasegura.test', rol: 'operador', activo: false } });

    expect(resultado).toMatchObject({ id: 7, activo: false });
  });
});

describe('HttpExitService', () => {
  let http: HttpTestingController;
  let service: HttpExitService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.runInInjectionContext(() => new HttpExitService());
  });

  afterEach(() => http.verify());

  it('consulta la estancia por placa y sede', () => {
    let resultado: ExitSession | null | undefined;

    service.lookup(' abc123 ', 1).subscribe(session => resultado = session);
    const consulta = http.expectOne(request => request.url.endsWith('/accesos/estancia'));
    expect(consulta.request.params.get('placa')).toBe('ABC123');
    expect(consulta.request.params.get('sede_id')).toBe('1');
    consulta.flush({ placa: 'ABC123', salida: { barrera: 'cerrada', motivo: 'COBRO_PENDIENTE' } });

    expect(resultado?.salida.motivo).toBe('COBRO_PENDIENTE');
  });

  it('sin ingreso activo (404) devuelve null y otros errores se propagan', () => {
    let sinIngreso: ExitSession | null | undefined;
    let fallo: unknown;

    service.lookup('JKL789', 1).subscribe(session => sinIngreso = session);
    http.expectOne(request => request.url.endsWith('/accesos/estancia')).flush({ message: 'No hay un ingreso activo.' }, { status: 404, statusText: 'Not Found' });
    expect(sinIngreso).toBeNull();

    service.lookup('JKL789', 1).subscribe({ error: error => fallo = error });
    http.expectOne(request => request.url.endsWith('/accesos/estancia')).flush({}, { status: 500, statusText: 'Error' });
    expect(fallo).toBeTruthy();
  });

  it('pide los carriles de salida y registra la salida en el carril elegido', () => {
    service.lanes(1).subscribe();
    const carriles = http.expectOne(request => request.url.endsWith('/carriles'));
    expect(carriles.request.params.get('tipo')).toBe('salida');
    carriles.flush([]);

    service.registerExit({ placa: 'ABC123', confianza: 0.95, sede_id: 1, carril_id: 2 }).subscribe();
    const salida = http.expectOne(request => request.url.endsWith('/accesos/salida'));
    expect(salida.request.method).toBe('POST');
    expect(salida.request.body).toEqual({ placa: 'ABC123', confianza: 0.95, sede_id: 1, carril_id: 2 });
    salida.flush({});
  });
});

describe('HttpTarifaService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('toma los tipos de vehículo del catálogo con su nombre exacto', () => {
    const service = TestBed.runInInjectionContext(() => new HttpTarifaService());
    let tipos: string[] = [];

    service.vehicleTypes().subscribe(nombres => tipos = nombres);
    http.expectOne(request => request.url.endsWith('/tipos-vehiculo')).flush({
      data: [{ id: 1, nombre: 'Carro', patron_placa: '^[A-Z]{3}[0-9]{3}$' }, { id: 2, nombre: 'Moto', patron_placa: '^[A-Z]{3}[0-9]{2}[A-Z]$' }],
    });

    expect(tipos).toEqual(['Carro', 'Moto']);
  });
});

describe('HttpParkingCapacityService: carriles', () => {
  let http: HttpTestingController;
  let service: HttpParkingCapacityService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.runInInjectionContext(() => new HttpParkingCapacityService());
  });

  afterEach(() => http.verify());

  it('lista todos los carriles de la sede, sin filtrar por tipo', () => {
    service.lanes(2).subscribe();
    const listado = http.expectOne(request => request.url.endsWith('/carriles'));
    expect(listado.request.params.get('sede_id')).toBe('2');
    expect(listado.request.params.has('tipo')).toBe(false);
    listado.flush([]);
  });

  it('crea el carril con el nombre sin espacios en los extremos', () => {
    let creado: LaneOption | undefined;

    service.createLane({ sede_id: 2, nombre: ' Entrada 1 ', tipo: 'entrada' }).subscribe(lane => creado = lane);
    const crear = http.expectOne(request => request.url.endsWith('/carriles'));
    expect(crear.request.method).toBe('POST');
    expect(crear.request.body).toEqual({ sede_id: 2, nombre: 'Entrada 1', tipo: 'entrada' });
    crear.flush({ id: 3, sede_id: 2, nombre: 'Entrada 1', tipo: 'entrada' });

    expect(creado).toEqual({ id: 3, sede_id: 2, nombre: 'Entrada 1', tipo: 'entrada' });
  });
});

describe('HttpAuthService: usuario de la sesión', () => {
  const OPERADOR: Usuario = { id: 2, nombre: 'Operador', email: 'operador@placasegura.test', rol: 'operador' };
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    localStorage.setItem('placasegura_token', 'token-de-prueba');
  });

  afterEach(() => {
    // verify() también comprueba que sessionUser no hizo peticiones.
    http.verify();
    localStorage.removeItem('placasegura_token');
  });

  it('sessionUser entrega el usuario que validó currentUser, sin volver a consultar al servidor', () => {
    const service = TestBed.runInInjectionContext(() => new HttpAuthService());
    const vistos: Array<Usuario | null> = [];

    service.sessionUser().subscribe(usuario => vistos.push(usuario));
    service.currentUser().subscribe();
    http.expectOne(request => request.url.endsWith('/auth/me')).flush({ user: OPERADOR });

    expect(vistos).toEqual([null, OPERADOR]);
  });
});

describe('cumpleReglaTarifaNocturna', () => {
  it('exige que la nocturna sea menor que la diurna, salvo si ambas son gratuitas', () => {
    expect(cumpleReglaTarifaNocturna('nocturna', 4000, 5000)).toBe(true);
    expect(cumpleReglaTarifaNocturna('nocturna', 5000, 5000)).toBe(false);
    expect(cumpleReglaTarifaNocturna('diurna', 3000, 4000)).toBe(false);
    expect(cumpleReglaTarifaNocturna('diurna', 0, 0)).toBe(true);
  });
});
