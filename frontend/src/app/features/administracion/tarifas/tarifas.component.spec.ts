import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import {
  AUTH_SERVICE, LANE_SERVICE, MockAuthService, MockLaneService, MockTarifaService, NuevaTarifa, TARIFF_SERVICE, TarifaConfigurada,
} from '../../../core/api/parking.services';
import { TarifasComponent } from './tarifas.component';

/** Sede sin tarifas y catálogo con nombres en mayúscula, como en una base cargada a mano. */
class TarifasSedeNueva extends MockTarifaService {
  readonly creadas: NuevaTarifa[] = [];

  override vehicleTypes(): Observable<string[]> { return of(['Carro', 'Moto']); }
  override list(_siteId: number): Observable<TarifaConfigurada[]> { return of([]); }
  override create(tarifa: NuevaTarifa): Observable<TarifaConfigurada> {
    this.creadas.push(tarifa);
    return super.create(tarifa);
  }
}

async function estabilizar(fixture: ComponentFixture<TarifasComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('TarifasComponent', () => {
  it('muestra los tipos del catálogo y crea la tarifa con su nombre exacto', async () => {
    const tarifas = new TarifasSedeNueva();
    await TestBed.configureTestingModule({
      imports: [TarifasComponent],
      providers: [
        { provide: LANE_SERVICE, useClass: MockLaneService },
        { provide: TARIFF_SERVICE, useValue: tarifas },
        { provide: AUTH_SERVICE, useClass: MockAuthService },
      ],
    }).compileComponents();
    TestBed.inject(AUTH_SERVICE).signIn({ email: 'admin@placasegura.test', password: 'password' });

    const fixture = TestBed.createComponent(TarifasComponent);
    await estabilizar(fixture);
    const element = fixture.nativeElement as HTMLElement;

    // Una tarjeta por tipo del catálogo, sin duplicar "carro" escrito a mano.
    expect([...element.querySelectorAll('h3')].map(titulo => titulo.textContent?.trim()).filter(texto => !texto?.startsWith('Franja')))
      .toEqual(['Carro', 'Moto']);

    const valor = element.querySelector<HTMLInputElement>('[id="nueva-Carro:diurna"]')!;
    valor.value = '5500';
    valor.dispatchEvent(new Event('input'));
    await estabilizar(fixture);
    [...valor.parentElement!.querySelectorAll('button')].find(boton => boton.textContent?.includes('Crear'))!.click();
    await estabilizar(fixture);

    expect(tarifas.creadas).toEqual([{ sede_id: 1, tipo_vehiculo: 'Carro', franja: 'diurna', valor: 5500 }]);
  });
});
