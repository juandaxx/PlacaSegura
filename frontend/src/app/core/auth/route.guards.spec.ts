import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { routes } from '../../app.routes';
import { AUTH_SERVICE, MockAuthService } from '../api/parking.services';
import { roleGuard } from './route.guards';

const OPERACION = ['entrada', 'salida', 'cupos', 'pagos'];
const ADMINISTRACION = ['tarifas', 'eventos-cobros', 'usuarios', 'configuracion'];

function iniciarSesion(email: string): void {
  TestBed.inject(AUTH_SERVICE).signIn({ email, password: 'password' });
}

/** Ejecuta roleGuard con los datos reales de la ruta: 'permitido' o la URL a la que redirige. */
async function destino(path: string): Promise<string> {
  const ruta = routes.find(route => route.path === path);
  expect(ruta, `No existe la ruta /${path}`).toBeDefined();
  const snapshot = { data: ruta?.data ?? {} } as unknown as ActivatedRouteSnapshot;
  const resultado = await firstValueFrom(
    TestBed.runInInjectionContext(() => roleGuard(snapshot, {} as RouterStateSnapshot)) as Observable<boolean | UrlTree>,
  );
  return resultado === true ? 'permitido' : TestBed.inject(Router).serializeUrl(resultado as UrlTree);
}

describe('Rutas por rol', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AUTH_SERVICE, useClass: MockAuthService }] });
  });

  it('el operador que entra por la URL a Administración vuelve al dashboard', async () => {
    iniciarSesion('operador@placasegura.test');

    for (const path of ADMINISTRACION) {
      expect(await destino(path), `/${path}`).toBe('/dashboard');
    }
  });

  it('el operador entra a las pantallas de operación', async () => {
    iniciarSesion('operador@placasegura.test');

    for (const path of OPERACION) {
      expect(await destino(path), `/${path}`).toBe('permitido');
    }
  });

  it('el administrador entra a todas las pantallas', async () => {
    iniciarSesion('admin@placasegura.test');

    for (const path of [...OPERACION, ...ADMINISTRACION]) {
      expect(await destino(path), `/${path}`).toBe('permitido');
    }
  });
});
