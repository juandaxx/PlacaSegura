import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AUTH_SERVICE, MockAuthService } from './core/api/parking.services';
import { DashboardLayoutComponent } from './layout/dashboard-layout.component';

describe('DashboardLayoutComponent', () => {
  it('creates the shared dashboard shell', async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardLayoutComponent],
      // El menú y la barra superior leen la sesión.
      providers: [provideRouter([]), { provide: AUTH_SERVICE, useClass: MockAuthService }],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardLayoutComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-topbar')).toBeTruthy();
  });
});
