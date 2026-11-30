import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { AUTH_SERVICE, ChargeLogEntry, EVENTS_AND_CHARGES_SERVICE, MockAuthService, MockEventsAndChargesService } from '../../../core/api/parking.services';
import { EventosCobrosComponent } from './eventos-cobros.component';

/** Guarda las anulaciones que la pantalla envía al backend. */
class CobrosRegistrados extends MockEventsAndChargesService {
  readonly anulaciones: Array<{ id: number; motivo: string }> = [];

  override cancelCharge(id: number, motivo: string): Observable<ChargeLogEntry> {
    this.anulaciones.push({ id, motivo });
    return super.cancelCharge(id, motivo);
  }
}

async function estabilizar(fixture: ComponentFixture<EventosCobrosComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

/** Abre la pantalla como administrador en la pestaña de cobros. */
async function abrirCobros(cobros: CobrosRegistrados): Promise<ComponentFixture<EventosCobrosComponent>> {
  await TestBed.configureTestingModule({
    imports: [EventosCobrosComponent],
    providers: [
      { provide: EVENTS_AND_CHARGES_SERVICE, useValue: cobros },
      { provide: AUTH_SERVICE, useClass: MockAuthService },
    ],
  }).compileComponents();
  TestBed.inject(AUTH_SERVICE).signIn({ email: 'admin@placasegura.test', password: 'password' });

  const fixture = TestBed.createComponent(EventosCobrosComponent);
  await estabilizar(fixture);
  boton(fixture, 'Cobros').click();
  await estabilizar(fixture);
  return fixture;
}

function boton(fixture: ComponentFixture<EventosCobrosComponent>, texto: string): HTMLButtonElement {
  const botones = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  return botones.find(item => item.textContent?.trim() === texto) ?? botones.find(item => item.textContent?.includes(texto))!;
}

async function escribirMotivo(fixture: ComponentFixture<EventosCobrosComponent>, motivo: string): Promise<void> {
  const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('#motivo-anulacion')!;
  campo.value = motivo;
  campo.dispatchEvent(new Event('input'));
  await estabilizar(fixture);
}

describe('EventosCobrosComponent: anulación', () => {
  it('pide un motivo y lo envía al anular un cobro pendiente', async () => {
    const cobros = new CobrosRegistrados();
    const fixture = await abrirCobros(cobros);
    const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    boton(fixture, 'Anular').click();
    await estabilizar(fixture);
    expect(texto()).toContain('Anular cobro #801');
    expect(boton(fixture, 'Confirmar anulación').disabled).toBe(true);

    await escribirMotivo(fixture, 'ok');
    expect(boton(fixture, 'Confirmar anulación').disabled).toBe(true);

    await escribirMotivo(fixture, '  Cortesía autorizada por la gerencia  ');
    boton(fixture, 'Confirmar anulación').click();
    await estabilizar(fixture);

    expect(cobros.anulaciones).toEqual([{ id: 801, motivo: 'Cortesía autorizada por la gerencia' }]);
    expect(texto()).toContain('Motivo: Cortesía autorizada por la gerencia');
    expect(texto()).not.toContain('Anular cobro #801');
  });

  it('muestra el motivo, quién y cuándo en los cobros ya anulados', async () => {
    const fixture = await abrirCobros(new CobrosRegistrados());
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(texto).toContain('Motivo: Lectura duplicada de la cámara');
    expect(texto).toContain('Administrador de demostración');
  });
});
