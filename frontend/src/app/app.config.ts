import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  AUTH_SERVICE,
  ENTRY_LANE_SERVICE,
  EVENTS_AND_CHARGES_SERVICE,
  HttpAuthService,
  HttpEventsAndChargesService,
  HttpLaneService,
  HttpParkingCapacityService,
  HttpPaymentService,
  HttpSystemConfigurationService,
  HttpTarifaService,
  HttpUsersService,
  LANE_SERVICE,
  MOCK_BACKEND_PROVIDERS,
  PARKING_CAPACITY_SERVICE,
  PAYMENT_SERVICE,
  SYSTEM_CONFIGURATION_SERVICE,
  TARIFF_SERVICE,
  USERS_SERVICE,
} from './core/api/parking.services';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { UiPreferencesService } from './core/preferences/ui-preferences.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(UiPreferencesService).initialize()),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    // Datos de prueba para la pantalla que aun no esta conectada (salida).
    ...MOCK_BACKEND_PROVIDERS,
    // Pantallas conectadas al backend real: reemplazan al mock del mismo token.
    { provide: AUTH_SERVICE, useClass: HttpAuthService },
    { provide: LANE_SERVICE, useClass: HttpLaneService },
    { provide: ENTRY_LANE_SERVICE, useClass: HttpLaneService },
    { provide: PARKING_CAPACITY_SERVICE, useClass: HttpParkingCapacityService },
    { provide: PAYMENT_SERVICE, useClass: HttpPaymentService },
    { provide: TARIFF_SERVICE, useClass: HttpTarifaService },
    { provide: EVENTS_AND_CHARGES_SERVICE, useClass: HttpEventsAndChargesService },
    { provide: USERS_SERVICE, useClass: HttpUsersService },
    { provide: SYSTEM_CONFIGURATION_SERVICE, useClass: HttpSystemConfigurationService },
  ]
};
