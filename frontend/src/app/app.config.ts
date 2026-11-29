import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HTTP_BACKEND_PROVIDERS } from './core/api/parking.services';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { UiPreferencesService } from './core/preferences/ui-preferences.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(UiPreferencesService).initialize()),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    // Todas las pantallas usan el backend real. Los mocks (MOCK_BACKEND_PROVIDERS) quedan para las pruebas.
    ...HTTP_BACKEND_PROVIDERS,
  ]
};
