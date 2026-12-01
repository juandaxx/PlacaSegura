import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AUTH_SERVICE, EXIT_SERVICE, MockAuthService, MockExitService } from '../../../core/api/parking.services';
import { CameraPanelComponent } from '../../../shared/components/camera-panel.component';
import { SalidaComponent } from './salida.component';

async function estabilizar(fixture: ComponentFixture<SalidaComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function renderizar(): Promise<ComponentFixture<SalidaComponent>> {
  await TestBed.configureTestingModule({
    imports: [SalidaComponent],
    providers: [
      { provide: EXIT_SERVICE, useClass: MockExitService },
      { provide: AUTH_SERVICE, useClass: MockAuthService },
    ],
  }).compileComponents();
  TestBed.inject(AUTH_SERVICE).signIn({ email: 'operador@placasegura.test', password: 'password' });

  const fixture = TestBed.createComponent(SalidaComponent);
  await estabilizar(fixture);
  return fixture;
}

/** Lectura del OCR con confianza alta. */
async function leerConCamara(fixture: ComponentFixture<SalidaComponent>, placa: string): Promise<void> {
  const camera = fixture.debugElement.query(By.directive(CameraPanelComponent)).componentInstance as CameraPanelComponent;
  camera.plateRead.emit({ placa, confianza: 0.95 });
  await estabilizar(fixture);
}

/** El operador escribe o corrige la placa en el campo. */
async function escribirPlaca(fixture: ComponentFixture<SalidaComponent>, placa: string): Promise<void> {
  const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#placa-salida')!;
  input.value = placa;
  input.dispatchEvent(new Event('input'));
  await estabilizar(fixture);
}

async function enviarConsulta(fixture: ComponentFixture<SalidaComponent>): Promise<HTMLElement> {
  const element = fixture.nativeElement as HTMLElement;
  element.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await estabilizar(fixture);
  return element;
}

async function consultar(fixture: ComponentFixture<SalidaComponent>, placa: string): Promise<HTMLElement> {
  await leerConCamara(fixture, placa);
  return enviarConsulta(fixture);
}

async function procesarSalida(fixture: ComponentFixture<SalidaComponent>): Promise<void> {
  const element = fixture.nativeElement as HTMLElement;
  [...element.querySelectorAll('button')].find(button => button.textContent?.includes('Procesar salida'))!.click();
  await estabilizar(fixture);
}

describe('SalidaComponent', () => {
  it('con el cobro pagado procesa la salida y abre la barrera', async () => {
    const fixture = await renderizar();

    const element = await consultar(fixture, 'ABC123');
    expect(element.textContent).toContain('Cobro pagado');
    expect(element.textContent).toContain('1 h 15 min');
    expect(element.textContent).toContain('Carril de salida 1');

    await procesarSalida(fixture);
    expect(element.textContent).toContain('Salida autorizada: barrera abierta');
    expect(element.textContent).toContain('Consultar otra placa');
  });

  it('con el cobro pendiente la barrera sigue cerrada', async () => {
    const fixture = await renderizar();

    const element = await consultar(fixture, 'XYZ987');
    expect(element.textContent).toContain('Salida pendiente de pago');

    await procesarSalida(fixture);
    expect(element.textContent).toContain('Barrera cerrada: cobro pendiente');
    expect(element.textContent).toContain('Procesar salida');
  });

  it('si el operador corrige la placa leída, la salida queda como lectura manual', async () => {
    const fixture = await renderizar();

    await leerConCamara(fixture, 'ABC128');
    await escribirPlaca(fixture, 'ABC123');
    const element = await enviarConsulta(fixture);
    expect(element.textContent).toContain('Placa escrita a mano');

    await procesarSalida(fixture);
    expect(element.textContent).toContain('Validación manual requerida');
  });

  it('al cambiar la placa descarta la consulta de la placa anterior', async () => {
    const fixture = await renderizar();

    const element = await consultar(fixture, 'ABC123');
    expect(element.textContent).toContain('Detalle del vehículo');

    await escribirPlaca(fixture, 'XYZ987');
    expect(element.textContent).not.toContain('Detalle del vehículo');
  });

  it('avisa cuando la placa no tiene un ingreso activo', async () => {
    const fixture = await renderizar();

    const element = await consultar(fixture, 'JKL789');
    expect(element.textContent).toContain('No se encontró un ingreso activo');
    expect(element.textContent).not.toContain('Detalle del vehículo');
  });
});
