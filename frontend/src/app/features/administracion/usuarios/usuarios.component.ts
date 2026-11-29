import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { mensajeDeError } from '../../../core/api/api-errors';
import { AUTH_SERVICE, CambiosUsuario, NuevoUsuario, USERS_SERVICE, UsuarioGestion } from '../../../core/api/parking.services';
import { StatusBannerComponent } from '../../../shared/components/status-banner.component';

type RoleFilter = 'todos' | 'operador' | 'administrador';
type StatusFilter = 'todos' | 'activos' | 'inactivos';

@Component({
  selector: 'app-usuarios',
  imports: [TitleCasePipe, StatusBannerComponent],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administración</p>
          <h1 class="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Usuarios</h1>
          <p class="mt-2 text-sm text-muted">Crea cuentas, asigna roles y administra el acceso al sistema.</p>
        </div>
        <button type="button" class="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-strong" (click)="abrirCreacion()">Crear usuario</button>
      </header>

      @if (error()) { <app-status-banner kind="danger" title="No se pudo completar la operación" [description]="error()!" icon="!" /> }
      @if (mensaje()) { <app-status-banner kind="success" title="Cambios guardados" [description]="mensaje()!" icon="✓" /> }

      @if (formularioAbierto()) {
        <article class="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
          <div class="flex items-start justify-between gap-4"><div><h2 class="font-heading text-lg font-semibold text-ink">{{ editandoId() === null ? 'Nuevo usuario' : 'Editar usuario' }}</h2><p class="mt-1 text-sm text-muted">Las contraseñas nunca se muestran en la tabla.</p></div><button type="button" class="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:bg-canvas" (click)="cerrarFormulario()">Cerrar</button></div>
          <form class="mt-5 grid gap-4 sm:grid-cols-2" (submit)="$event.preventDefault(); guardarUsuario()">
            <label class="text-sm font-medium text-ink">Nombre completo
              <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="formulario().nombre" (input)="cambiarCampo('nombre', $event)" maxlength="100" autocomplete="name" required />
            </label>
            <label class="text-sm font-medium text-ink">Correo electrónico
              <input type="email" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="formulario().email" (input)="cambiarCampo('email', $event)" maxlength="150" autocomplete="email" required />
            </label>
            <label class="text-sm font-medium text-ink">Rol
              <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 disabled:bg-canvas disabled:text-muted" [value]="formulario().rol" (change)="cambiarRol($event)" [disabled]="esCuentaPropia()"><option value="operador">Operador</option><option value="administrador">Administrador</option></select>
            </label>
            <label class="text-sm font-medium text-ink">{{ editandoId() === null ? 'Contraseña' : 'Nueva contraseña (opcional)' }}
              <input type="password" class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" [value]="formulario().password" (input)="cambiarCampo('password', $event)" [required]="editandoId() === null" minlength="8" maxlength="72" autocomplete="new-password" />
              <span class="mt-1 block text-xs font-normal text-muted">{{ editandoId() === null ? 'Debe tener entre 8 y 72 caracteres.' : 'Déjala vacía para conservar la actual.' }}</span>
            </label>
            @if (editandoId() !== null) {
              <label class="flex items-center gap-3 text-sm font-medium text-ink sm:col-span-2"><input type="checkbox" class="size-4 accent-primary" [checked]="formulario().activo" (change)="cambiarActivo($event)" [disabled]="esCuentaPropia()" />Cuenta activa</label>
            }
            @if (esCuentaPropia()) {
              <p class="text-xs text-muted sm:col-span-2">Es tu cuenta: no puedes cambiar tu rol ni desactivarla. Si cambias tu contraseña, se cerrará tu sesión y deberás ingresar de nuevo.</p>
            }
            <div class="flex flex-wrap gap-3 sm:col-span-2"><button type="submit" class="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : (editandoId() === null ? 'Crear usuario' : 'Guardar cambios') }}</button><button type="button" class="rounded-lg border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-canvas" (click)="cerrarFormulario()">Cancelar</button></div>
          </form>
        </article>
      }

      <section class="grid gap-4 sm:grid-cols-3" aria-label="Resumen de usuarios">
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Usuarios registrados</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ usuarios().length }}</p></article>
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Cuentas activas</p><p class="mt-2 font-heading text-3xl font-semibold text-emerald-700">{{ totalActivos() }}</p></article>
        <article class="rounded-card border border-line bg-surface p-5 shadow-card"><p class="text-sm text-muted">Administradores</p><p class="mt-2 font-heading text-3xl font-semibold text-ink">{{ totalAdministradores() }}</p></article>
      </section>

      <section class="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div class="grid gap-3 border-b border-line p-4 sm:grid-cols-[minmax(200px,1fr)_190px_190px] sm:p-5">
          <label class="text-xs font-semibold text-muted">Buscar usuario
            <input class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="busqueda()" (input)="busqueda.set($any($event.target).value)" placeholder="Nombre o correo" />
          </label>
          <label class="text-xs font-semibold text-muted">Rol
            <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="filtroRol()" (change)="filtroRol.set($any($event.target).value)"><option value="todos">Todos</option><option value="operador">Operador</option><option value="administrador">Administrador</option></select>
          </label>
          <label class="text-xs font-semibold text-muted">Estado
            <select class="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink" [value]="filtroEstado()" (change)="filtroEstado.set($any($event.target).value)"><option value="todos">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select>
          </label>
        </div>

        @if (cargando()) {
          <p class="p-8 text-center text-sm text-muted" role="status">Cargando usuarios…</p>
        } @else if (usuariosFiltrados().length) {
          <div class="overflow-x-auto">
            <table class="min-w-full text-left text-sm">
              <thead class="bg-canvas text-[11px] uppercase tracking-wide text-muted"><tr><th class="px-5 py-3">Usuario</th><th class="px-5 py-3">Rol</th><th class="px-5 py-3">Estado</th><th class="px-5 py-3">Acceso</th><th class="px-5 py-3"><span class="sr-only">Acciones</span></th></tr></thead>
              <tbody class="divide-y divide-line">
                @for (usuario of usuariosFiltrados(); track usuario.id) {
                  <tr class="hover:bg-canvas/60">
                    <td class="px-5 py-3"><p class="font-medium text-ink">{{ usuario.nombre }}</p><p class="mt-0.5 text-xs text-muted">{{ usuario.email }}</p></td>
                    <td class="px-5 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" [class.bg-blue-50]="usuario.rol === 'operador'" [class.text-blue-700]="usuario.rol === 'operador'" [class.bg-violet-50]="usuario.rol === 'administrador'" [class.text-violet-700]="usuario.rol === 'administrador'">{{ usuario.rol | titlecase }}</span></td>
                    <td class="px-5 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" [class.bg-emerald-50]="usuario.activo" [class.text-emerald-700]="usuario.activo" [class.bg-slate-100]="!usuario.activo" [class.text-slate-600]="!usuario.activo">{{ usuario.activo ? 'Activo' : 'Inactivo' }}</span></td>
                    <td class="px-5 py-3 text-xs text-muted">{{ usuario.id === usuarioActualId() ? 'Tu cuenta' : 'Personal autorizado' }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right"><div class="flex items-center justify-end gap-3"><button type="button" class="text-xs font-semibold text-primary hover:underline" (click)="abrirEdicion(usuario)">Editar</button>
                      @if (usuario.id !== usuarioActualId()) {
                        @if (confirmandoEstadoId() === usuario.id) {
                          <div class="flex items-center gap-2"><button type="button" class="text-xs font-semibold text-red-700 hover:underline" [disabled]="actualizandoEstadoId() === usuario.id" (click)="confirmarCambioEstado(usuario)">{{ actualizandoEstadoId() === usuario.id ? 'Guardando…' : 'Confirmar' }}</button><button type="button" class="text-xs text-muted hover:underline" (click)="confirmandoEstadoId.set(null)">Cancelar</button></div>
                        } @else {
                          <button type="button" class="text-xs font-semibold hover:underline" [class.text-red-700]="usuario.activo" [class.text-emerald-700]="!usuario.activo" (click)="confirmandoEstadoId.set(usuario.id)">{{ usuario.activo ? 'Desactivar' : 'Activar' }}</button>
                        }
                      }
                    </div></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="p-8 text-center text-sm text-muted">No hay usuarios que coincidan con esos filtros.</p>
        }
      </section>
    </div>
  `,
})
export class UsuariosComponent implements OnInit {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly router = inject(Router);
  private readonly usersService = inject(USERS_SERVICE);
  protected readonly usuarios = signal<UsuarioGestion[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly formularioAbierto = signal(false);
  protected readonly editandoId = signal<string | number | null>(null);
  protected readonly formulario = signal({ nombre: '', email: '', password: '', rol: 'operador' as 'operador' | 'administrador', activo: true });
  protected readonly busqueda = signal('');
  protected readonly filtroRol = signal<RoleFilter>('todos');
  protected readonly filtroEstado = signal<StatusFilter>('todos');
  protected readonly usuarioActualId = signal<string | number | null>(null);
  protected readonly confirmandoEstadoId = signal<string | number | null>(null);
  protected readonly actualizandoEstadoId = signal<string | number | null>(null);
  protected readonly usuariosFiltrados = computed(() => {
    const query = this.busqueda().trim().toLowerCase();
    return this.usuarios().filter(user =>
      (!query || user.nombre.toLowerCase().includes(query) || user.email.toLowerCase().includes(query))
      && (this.filtroRol() === 'todos' || user.rol === this.filtroRol())
      && (this.filtroEstado() === 'todos' || (this.filtroEstado() === 'activos' ? user.activo : !user.activo)),
    );
  });
  /** El backend no deja que un administrador se quite el rol o se desactive a sí mismo. */
  protected readonly esCuentaPropia = computed(() => this.editandoId() !== null && this.editandoId() === this.usuarioActualId());
  protected readonly totalActivos = computed(() => this.usuarios().filter(user => user.activo).length);
  protected readonly totalAdministradores = computed(() => this.usuarios().filter(user => user.rol === 'administrador').length);

  ngOnInit(): void {
    this.auth.currentUser().pipe(take(1)).subscribe(user => this.usuarioActualId.set(user?.id ?? null));
    this.cargarUsuarios();
  }

  private cargarUsuarios(): void {
    this.cargando.set(true);
    this.usersService.list().pipe(take(1)).subscribe({
      next: users => { this.usuarios.set(users); this.cargando.set(false); },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo cargar la lista de usuarios.')); this.cargando.set(false); },
    });
  }

  protected abrirCreacion(): void {
    this.editandoId.set(null);
    this.formulario.set({ nombre: '', email: '', password: '', rol: 'operador', activo: true });
    this.formularioAbierto.set(true);
    this.error.set('');
    this.mensaje.set('');
  }

  protected abrirEdicion(user: UsuarioGestion): void {
    this.editandoId.set(user.id);
    this.formulario.set({ nombre: user.nombre, email: user.email, password: '', rol: user.rol, activo: user.activo });
    this.formularioAbierto.set(true);
    this.error.set('');
    this.mensaje.set('');
  }

  protected cerrarFormulario(): void { this.formularioAbierto.set(false); this.editandoId.set(null); }
  protected cambiarCampo(field: 'nombre' | 'email' | 'password', event: Event): void {
    this.formulario.update(value => ({ ...value, [field]: (event.target as HTMLInputElement).value }));
  }
  protected cambiarRol(event: Event): void {
    this.formulario.update(value => ({ ...value, rol: (event.target as HTMLSelectElement).value as 'operador' | 'administrador' }));
  }
  protected cambiarActivo(event: Event): void {
    this.formulario.update(value => ({ ...value, activo: (event.target as HTMLInputElement).checked }));
  }

  protected guardarUsuario(): void {
    const form = this.formulario();
    if (!form.nombre.trim() || !form.email.trim() || (this.editandoId() === null && form.password.length < 8) || (form.password && form.password.length < 8)) return;
    this.guardando.set(true);
    this.error.set('');
    this.mensaje.set('');
    const cuentaPropia = this.esCuentaPropia();
    const operation = this.editandoId() === null
      ? this.usersService.create({ nombre: form.nombre.trim(), email: form.email.trim(), password: form.password, rol: form.rol })
      : this.usersService.update(this.editandoId()!, {
        nombre: form.nombre.trim(), email: form.email.trim(),
        ...(cuentaPropia ? {} : { rol: form.rol, activo: form.activo }),
        ...(form.password ? { password: form.password } : {}),
      });
    operation.pipe(take(1)).subscribe({
      next: user => {
        // Al cambiar la contraseña el backend cierra todas las sesiones de esa cuenta, incluida la actual.
        if (cuentaPropia && form.password) {
          this.auth.signOut().pipe(take(1)).subscribe(() => this.router.navigate(['/login']));
          return;
        }
        this.usuarios.update(users => this.editandoId() === null ? [user, ...users] : users.map(item => item.id === user.id ? user : item));
        this.mensaje.set(this.editandoId() === null ? 'El usuario se creó correctamente.' : 'Los datos del usuario se actualizaron.');
        this.guardando.set(false);
        this.cerrarFormulario();
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo guardar el usuario.')); this.guardando.set(false); },
    });
  }

  protected confirmarCambioEstado(user: UsuarioGestion): void {
    if (user.id === this.usuarioActualId()) return;
    this.actualizandoEstadoId.set(user.id);
    this.error.set('');
    this.mensaje.set('');
    this.usersService.update(user.id, { activo: !user.activo }).pipe(take(1)).subscribe({
      next: updated => {
        this.usuarios.update(users => users.map(item => item.id === updated.id ? updated : item));
        this.mensaje.set(updated.activo ? `${updated.nombre} ahora tiene acceso.` : `Se desactivó el acceso de ${updated.nombre}.`);
        this.confirmandoEstadoId.set(null);
        this.actualizandoEstadoId.set(null);
      },
      error: error => { this.error.set(mensajeDeError(error, 'No se pudo cambiar el estado de la cuenta.')); this.confirmandoEstadoId.set(null); this.actualizandoEstadoId.set(null); },
    });
  }
}
