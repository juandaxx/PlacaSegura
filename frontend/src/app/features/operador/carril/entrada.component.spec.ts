import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Observable, of } from 'rxjs';
import { AUTH_SERVICE, ENTRY_LANE_SERVICE, EntryReading, EntryResult, MockAuthService, MockLaneService } from '../../../core/api/parking.services';
import { CameraPanelComponent } from '../../../shared/components/camera-panel.component';
import { EntradaComponent } from './entrada.component';

/** Carril que deja la lectura pendiente de validacion manual y registra las confirmaciones. */
class CarrilConLecturaManual extends MockLaneService {
  readonly confirmaciones: Array<{ eventId: number; plate: string; operatorId: number }> = [];

  override registerEntry(reading: EntryReading): Observable<EntryResult> {
    return of({ evento_id: 77, barrera: 'cerrada', motivo: 'LECTURA_MANUAL', placa: reading.placa, tipo_vehiculo: 'carro', lectura_manual: true, cobro: null });
  }

  override confirmManual(eventId: number, plate: string, operatorId: number): Observable<EntryResult> {
    this.confirmaciones.push({ eventId, plate, operatorId });
    return super.confirmManual(eventId, plate, operatorId);
  }
}

async function renderizar(carril: MockLaneService): Promise<ComponentFixture<EntradaComponent>> {
  await TestBed.configureTestingModule({
    imports: [EntradaComponent],
    providers: [
      { provide: ENTRY_LANE_SERVICE, useValue: carril },
      { provide: AUTH_SERVICE, useClass: MockAuthService },
    ],
  }).compileComponents();
  TestBed.inject(AUTH_SERVICE).signIn({ email: 'operador@placasegura.test', password: 'password' });

  const fixture = TestBed.createComponent(EntradaComponent);
  await estabilizar(fixture);
  return fixture;
}

async function estabilizar(fixture: ComponentFixture<EntradaComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function procesarIngreso(fixture: ComponentFixture<EntradaComponent>, confianza = 0.95): Promise<void> {
  const camera = fixture.debugElement.query(By.directive(CameraPanelComponent)).componentInstance as CameraPanelComponent;
  camera.plateRead.emit({ placa: 'ABC123', confianza });
  await estabilizar(fixture);
  (fixture.nativeElement as HTMLElement).querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await estabilizar(fixture);
}

/** Carril que guarda las lecturas que recibe. */
class CarrilQueRegistra extends MockLaneService {
  readonly lecturas: EntryReading[] = [];

  override registerEntry(reading: EntryReading): Observable<EntryResult> {
    this.lecturas.push(reading);
    return super.registerEntry(reading);
  }
}

describe('EntradaComponent', () => {
  it('si el operador corrige la placa leída, la envía con confianza 0 (lectura manual)', async () => {
    const carril = new CarrilQueRegistra();
    const fixture = await renderizar(carril);
    const element = fixture.nativeElement as HTMLElement;

    const camera = fixture.debugElement.query(By.directive(CameraPanelComponent)).componentInstance as CameraPanelComponent;
    camera.plateRead.emit({ placa: 'ABC128', confianza: 0.95 });
    await estabilizar(fixture);
    const input = element.querySelector<HTMLInputElement>('input[placeholder="ABC123 o ABC12D"]')!;
    input.value = 'abc123';
    input.dispatchEvent(new Event('input'));
    await estabilizar(fixture);
    expect(element.textContent).toContain('Placa escrita a mano');

    element.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await estabilizar(fixture);

    expect(carril.lecturas).toEqual([expect.objectContaining({ placa: 'ABC123', confianza: 0 })]);
  });

  it('envía la confianza del OCR cuando la placa no se corrige', async () => {
    const carril = new CarrilQueRegistra();
    const fixture = await renderizar(carril);

    await procesarIngreso(fixture, 0.87);

    expect(carril.lecturas).toEqual([expect.objectContaining({ placa: 'ABC123', confianza: 0.87 })]);
  });

  it('registra la lectura simulada y muestra la barrera abierta', async () => {
    const fixture = await renderizar(new MockLaneService());

    await procesarIngreso(fixture, 0.95);

    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Carril de entrada');
    expect(content).toContain('ABC123');
    expect(content).toContain('Automóvil');
    expect(content).toContain('Barrera abierta');
  });

  it('confirma la lectura manual a nombre del usuario en sesión', async () => {
    const carril = new CarrilConLecturaManual();
    const fixture = await renderizar(carril);

    await procesarIngreso(fixture, 0.3);

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Validación manual requerida');
    expect(element.textContent).toContain('Operador de demostración');

    const confirmar = [...element.querySelectorAll('button')].find(button => button.textContent?.includes('Confirmar lectura'));
    confirmar!.click();
    await estabilizar(fixture);

    expect(carril.confirmaciones).toEqual([{ eventId: 77, plate: 'ABC123', operatorId: 1 }]);
  });
});
