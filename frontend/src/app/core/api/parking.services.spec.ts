import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Cobro } from '../models/parking.models';
import { ChargeLogEntry, HttpEventsAndChargesService, HttpPaymentService, cumpleReglaTarifaNocturna } from './parking.services';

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

  it('al anular devuelve el cobro con el mismo formato de la tabla', () => {
    const service = TestBed.runInInjectionContext(() => new HttpEventsAndChargesService());
    let resultado: ChargeLogEntry | undefined;

    service.cancelCharge(9).subscribe(cobro => resultado = cobro);
    const anular = http.expectOne(request => request.url.endsWith('/cobros/9/anular'));
    expect(anular.request.method).toBe('PATCH');
    anular.flush({ data: { ...COBRO_API, estado: 'anulado' } });
    http.expectOne(request => request.url.endsWith('/dashboard/sedes')).flush(SEDES);

    expect(resultado).toMatchObject({
      id: 9, estado: 'anulado', diaOperativo: '2026-11-29', tarifaAplicada: 'diurna', tipoVehiculo: 'carro', sede: 'Sede norte',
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

describe('cumpleReglaTarifaNocturna', () => {
  it('exige que la nocturna sea menor que la diurna, salvo si ambas son gratuitas', () => {
    expect(cumpleReglaTarifaNocturna('nocturna', 4000, 5000)).toBe(true);
    expect(cumpleReglaTarifaNocturna('nocturna', 5000, 5000)).toBe(false);
    expect(cumpleReglaTarifaNocturna('diurna', 3000, 4000)).toBe(false);
    expect(cumpleReglaTarifaNocturna('diurna', 0, 0)).toBe(true);
  });
});
