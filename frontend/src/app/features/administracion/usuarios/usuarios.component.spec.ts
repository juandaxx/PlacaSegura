import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable } from 'rxjs';
import { AUTH_SERVICE, CambiosUsuario, MockAuthService, MockUsersService, USERS_SERVICE, UsuarioGestion } from '../../../core/api/parking.services';
import { UsuariosComponent } from './usuarios.component';

/** Guarda los cambios que la pantalla envía al backend. */
class UsuariosRegistrados extends MockUsersService {
  readonly cambiosEnviados: Array<{ id: string | number; changes: CambiosUsuario }> = [];

  override update(id: string | number, changes: CambiosUsuario): Observable<UsuarioGestion> {
    this.cambiosEnviados.push({ id, changes });
    return super.update(id, changes);
  }
}

async function estabilizar(fixture: ComponentFixture<UsuariosComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('UsuariosComponent', () => {
  it('no deja cambiar el rol ni el estado de la cuenta propia', async () => {
    const usuarios = new UsuariosRegistrados();
    await TestBed.configureTestingModule({
      imports: [UsuariosComponent],
      providers: [
        provideRouter([]),
        { provide: USERS_SERVICE, useValue: usuarios },
        { provide: AUTH_SERVICE, useClass: MockAuthService },
      ],
    }).compileComponents();
    // El MockAuthService inicia sesión como el usuario 1, que es la administradora del mock.
    TestBed.inject(AUTH_SERVICE).signIn({ email: 'admin@demo.com', password: 'password' });

    const fixture = TestBed.createComponent(UsuariosComponent);
    await estabilizar(fixture);
    const element = fixture.nativeElement as HTMLElement;

    const filaPropia = [...element.querySelectorAll('tbody tr')].find(fila => fila.textContent?.includes('Tu cuenta'))!;
    expect(filaPropia.textContent).not.toContain('Desactivar');
    [...filaPropia.querySelectorAll('button')].find(boton => boton.textContent?.includes('Editar'))!.click();
    await estabilizar(fixture);

    expect(element.querySelector<HTMLSelectElement>('form select')!.disabled).toBe(true);
    expect(element.querySelector<HTMLInputElement>('form input[type="checkbox"]')!.disabled).toBe(true);
    expect(element.textContent).toContain('no puedes cambiar tu rol ni desactivarla');

    element.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await estabilizar(fixture);

    expect(usuarios.cambiosEnviados).toEqual([{ id: 1, changes: { nombre: 'Administradora Demo', email: 'admin@demo.com' } }]);
  });
});
