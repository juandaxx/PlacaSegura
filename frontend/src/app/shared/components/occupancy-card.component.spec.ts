import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OccupancyCardComponent } from './occupancy-card.component';

describe('OccupancyCardComponent', () => {
  let fixture: ComponentFixture<OccupancyCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [OccupancyCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(OccupancyCardComponent);
    fixture.componentRef.setInput('title', 'Carros');
    fixture.componentRef.setInput('occupied', 2);
    fixture.componentRef.setInput('total', 2);
  });

  it('muestra LLENO cuando se ocupan todos los cupos', () => {
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('LLENO');
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('100');
  });
});
