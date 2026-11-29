import { HttpErrorResponse } from '@angular/common/http';
import { mensajeDeError } from './api-errors';

describe('mensajeDeError', () => {
  it('muestra los errores de validación del backend', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { message: 'Datos inválidos.', errors: { valor: ['La tarifa nocturna debe ser menor que la diurna.'] } },
    });
    expect(mensajeDeError(error, 'Alternativo')).toBe('La tarifa nocturna debe ser menor que la diurna.');
  });

  it('muestra el mensaje de un rechazo del backend', () => {
    const error = new HttpErrorResponse({ status: 409, error: { message: 'El cobro ya fue pagado.' } });
    expect(mensajeDeError(error, 'Alternativo')).toBe('El cobro ya fue pagado.');
  });

  it('explica cuando el backend no responde o el rol no tiene permiso', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 0 }), 'Alternativo')).toContain('No se pudo conectar con el servidor');
    expect(mensajeDeError(new HttpErrorResponse({ status: 403, error: { message: 'Forbidden' } }), 'Alternativo')).toContain('permiso');
  });

  it('usa el texto alternativo si el error no trae mensaje', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 500, error: null }), 'Alternativo')).toBe('Alternativo');
    expect(mensajeDeError(new Error('fallo local'), 'Alternativo')).toBe('Alternativo');
  });
});
