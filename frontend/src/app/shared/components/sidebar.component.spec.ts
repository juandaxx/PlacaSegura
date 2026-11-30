import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AUTH_SERVICE, MockAuthService } from '../../core/api/parking.services';
import { SidebarComponent } from './sidebar.component';

const OPERACION = ['/entrada', '/salida', '/cupos', '/pagos'];
const ADMINISTRACION = ['/tarifas', '/eventos-cobros', '/usuarios', '/configuracion'];

async function renderizar(email: string | null): Promise<ComponentFixture<SidebarComponent>> {
  await TestBed.configureTestingModule({
    imports: [SidebarComponent],
    providers: [provideRouter([]), { provide: AUTH_SERVICE, useClass: MockAuthService }],
  }).compileComponents();
  if (email) TestBed.inject(AUTH_SERVICE).signIn({ email, password: 'password' });

  const fixture = TestBed.createComponent(SidebarComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function enlaces(fixture: ComponentFixture<SidebarComponent>): string[] {
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a')].map(enlace => enlace.getAttribute('href') ?? '');
}

function textoDelMenu(fixture: ComponentFixture<SidebarComponent>): string {
  return (fixture.nativeElement as HTMLElement).querySelector('nav')?.textContent ?? '';
}

describe('SidebarComponent', () => {
  it('al operador solo le muestra la operación, sin la sección Administración', async () => {
    const fixture = await renderizar('operador@placasegura.test');

    expect(enlaces(fixture)).toEqual(OPERACION);
    expect(textoDelMenu(fixture)).not.toContain('Administración');
    expect(textoDelMenu(fixture)).not.toContain('Tarifas');
  });

  it('al administrador le muestra la operación y la administración', async () => {
    const fixture = await renderizar('admin@placasegura.test');

    expect(enlaces(fixture)).toEqual([...OPERACION, ...ADMINISTRACION]);
    expect(textoDelMenu(fixture)).toContain('Administración');
  });

  it('oculta la administración cuando el administrador cierra sesión', async () => {
    const fixture = await renderizar('admin@placasegura.test');

    TestBed.inject(AUTH_SERVICE).signOut();
    fixture.detectChanges();

    expect(enlaces(fixture)).toEqual(OPERACION);
  });
});
