import { Component, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { map } from 'rxjs';
import { AUTH_SERVICE } from '../../core/api/parking.services';

interface NavigationItem {
  readonly label: string;
  readonly icon: string;
  readonly available: boolean;
  readonly route?: string;
}

@Component({
  selector: 'app-sidebar',
  template: `
    @if (open()) {
      <button type="button" aria-label="Cerrar menú" class="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" (click)="closeMenu.emit()"></button>
    }
    <aside class="fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-sidebar text-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0"
      [class.translate-x-0]="open()" [class.-translate-x-full]="!open()">
      <div class="flex h-[84px] items-center gap-3 border-b border-white/10 px-6">
        <a routerLink="/dashboard" (click)="closeMenu.emit()" aria-label="Ir al dashboard de Placa Segura"
          class="flex items-center gap-3 rounded-lg transition hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
        <span class="grid size-10 place-items-center rounded-xl bg-white/10 text-lg font-bold text-white" aria-hidden="true">PS</span>
        <div><p class="font-heading text-base font-semibold leading-5">Placa Segura</p><p class="mt-1 text-xs tracking-wide text-sidebar-muted">S.A.S.</p></div>
        </a>
        <button type="button" aria-label="Cerrar menú" class="ml-auto rounded-lg p-2 text-sidebar-muted hover:bg-white/10 lg:hidden" (click)="closeMenu.emit()">×</button>
      </div>
      <nav aria-label="Navegación principal" class="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        <p class="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">Operación</p>
        @for (item of operationItems; track item.label) { <ng-container *ngTemplateOutlet="navItem; context: { $implicit: item }" /> }
        @if (esAdministrador()) {
          <p class="mb-3 mt-8 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">Administración</p>
          @for (item of adminItems; track item.label) { <ng-container *ngTemplateOutlet="navItem; context: { $implicit: item }" /> }
        }
      </nav>
      <div class="border-t border-white/10 px-6 py-4 text-xs text-sidebar-muted">Sistema de parqueadero</div>
    </aside>
    <ng-template #navItem let-item>
      @if (item.available && item.route) {
        <a [routerLink]="item.route" routerLinkActive="bg-white/10 text-white" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" (click)="closeMenu.emit()"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-sidebar-muted transition hover:bg-white/5 hover:text-white">
          <span class="grid size-5 place-items-center text-base" aria-hidden="true">{{ item.icon }}</span><span>{{ item.label }}</span>
        </a>
      } @else {
        <button type="button" disabled [attr.aria-disabled]="true"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-sidebar-muted transition hover:bg-white/5 hover:text-white disabled:cursor-default disabled:opacity-75">
          <span class="grid size-5 place-items-center text-base" aria-hidden="true">{{ item.icon }}</span><span>{{ item.label }}</span>
        </button>
      }
    </ng-template>
  `,
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
})
export class SidebarComponent {
  readonly open = input(false);
  readonly closeMenu = output<void>();
  /** La sección Administración es solo del administrador; sus rutas también lo exigen (app.routes.ts). */
  protected readonly esAdministrador = toSignal(
    inject(AUTH_SERVICE).sessionUser().pipe(map(user => user?.rol === 'administrador')),
    { initialValue: false },
  );
  protected readonly operationItems: NavigationItem[] = [
    { label: 'Carril de entrada', icon: '↘', available: true, route: '/entrada' },
    { label: 'Carril de salida', icon: '↗', available: true, route: '/salida' },
    { label: 'Cupos', icon: '▦', available: true, route: '/cupos' },
    { label: 'Portal de pagos', icon: '$', available: true, route: '/pagos' },
  ];
  protected readonly adminItems: NavigationItem[] = [
    { label: 'Tarifas', icon: '◷', available: true, route: '/tarifas' },
    { label: 'Eventos y cobros', icon: '▤', available: true, route: '/eventos-cobros' },
    { label: 'Usuarios', icon: '♙', available: true, route: '/usuarios' },
    { label: 'Configuración', icon: '⚙', available: true, route: '/configuracion' },
  ];
}
