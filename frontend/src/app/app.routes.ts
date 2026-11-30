import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth/route.guards';
import { DashboardLayoutComponent } from './layout/dashboard-layout.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(module => module.LoginComponent),
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    component: DashboardLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./features/dashboard/dashboard.component').then(module => module.DashboardComponent) },
    ],
  },
  {
    path: 'entrada',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['operador', 'administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/operador/carril/entrada.component').then(module => module.EntradaComponent) },
    ],
  },
  {
    path: 'salida',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['operador', 'administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/operador/carril/salida.component').then(module => module.SalidaComponent) },
    ],
  },
  {
    path: 'cupos',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['operador', 'administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/administracion/cupos/cupos.component').then(module => module.CuposComponent) },
    ],
  },
  {
    path: 'pagos',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['operador', 'administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/operador/pagos/portal-pagos.component').then(module => module.PortalPagosComponent) },
    ],
  },
  // Administracion (tarifas, eventos y cobros, usuarios, configuracion): solo el administrador.
  // Al operador que entre por la URL, roleGuard lo devuelve al dashboard.
  {
    path: 'tarifas',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/administracion/tarifas/tarifas.component').then(module => module.TarifasComponent) },
    ],
  },
  {
    path: 'eventos-cobros',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/administracion/eventos-cobros/eventos-cobros.component').then(module => module.EventosCobrosComponent) },
    ],
  },
  {
    path: 'usuarios',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/administracion/usuarios/usuarios.component').then(module => module.UsuariosComponent) },
    ],
  },
  {
    path: 'configuracion',
    component: DashboardLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    children: [
      { path: '', loadComponent: () => import('./features/administracion/configuracion/configuracion.component').then(module => module.ConfiguracionComponent) },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
