import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { AUTH_SERVICE, HttpAuthService, MOCK_BACKEND_PROVIDERS } from './core/api/parking.services';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { UiPreferencesService } from './core/preferences/ui-preferences.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(UiPreferencesService).initialize()),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    ...MOCK_BACKEND_PROVIDERS,
    { provide: AUTH_SERVICE, useClass: HttpAuthService },
  ]
};
