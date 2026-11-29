import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { AUTH_SERVICE, LaneOption, MockAuthService, MockParkingCapacityService, NuevoCarril, PARKING_CAPACITY_SERVICE } from '../../../core/api/parking.services';
import { CuposComponent } from './cupos.component';

/** Guarda los carriles que la pantalla manda a crear. */
class CuposRegistrados extends MockParkingCapacityService {
  readonly creados: NuevoCarril[] = [];

  override createLane(lane: NuevoCarril): Observable<LaneOption> {
    this.creados.push(lane);
    return super.createLane(lane);
  }
}

async function estabilizar(fixture: ComponentFixture<CuposComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function renderizar(email: string, cupos: CuposRegistrados): Promise<ComponentFixture<CuposComponent>> {
  await TestBed.configureTestingModule({
    imports: [CuposComponent],
    providers: [
      { provide: PARKING_CAPACITY_SERVICE, useValue: cupos },
      { provide: AUTH_SERVICE, useClass: MockAuthService },
    ],
  }).compileComponents();
  TestBed.inject(AUTH_SERVICE).signIn({ email, password: 'password' });

  const fixture = TestBed.createComponent(CuposComponent);
  await estabilizar(fixture);
  return fixture;
}

async function escribirNombre(fixture: ComponentFixture<CuposComponent>, nombre: string): Promise<HTMLButtonElement> {
  const element = fixture.nativeElement as HTMLElement;
  const input = element.querySelector<HTMLInputElement>('input[placeholder="Ej. Entrada 2"]')!;
  input.value = nombre;
  input.dispatchEvent(new Event('input'));
  await estabilizar(fixture);
  return [...element.querySelectorAll('button')].find(boton => boton.textContent?.includes('Crear carril')) as HTMLButtonElement;
}

describe('CuposComponent: carriles', () => {
  it('el administrador ve los carriles de la sede y crea uno nuevo', async () => {
    const cupos = new CuposRegistrados();
    const fixture = await renderizar('admin@placasegura.test', cupos);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Carriles de entrada');
    expect(element.textContent).toContain('Entrada 1');
    expect(element.textContent).toContain('Salida 1');

    const select = element.querySelector<HTMLSelectElement>('form select')!;
    select.value = 'salida';
    select.dispatchEvent(new Event('change'));
    (await escribirNombre(fixture, '  Salida norte ')).click();
    await estabilizar(fixture);

    expect(cupos.creados).toEqual([{ sede_id: 1, nombre: 'Salida norte', tipo: 'salida' }]);
    expect(element.textContent).toContain('Salida norte');
    expect(element.textContent).toContain('se creó');
  });

  it('no deja crear un nombre repetido en la sede', async () => {
    const cupos = new CuposRegistrados();
    const fixture = await renderizar('admin@placasegura.test', cupos);

    const crear = await escribirNombre(fixture, 'ENTRADA 1');

    expect(crear.disabled).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ya existe un carril con ese nombre en esta sede.');
  });

  it('el operador ve los carriles pero no el formulario', async () => {
    const fixture = await renderizar('operador@placasegura.test', new CuposRegistrados());
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Entrada 1');
    expect(element.textContent).not.toContain('Nuevo carril');
  });
});
