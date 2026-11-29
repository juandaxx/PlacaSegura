import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte un error del API en un texto para el usuario. Usa el mensaje que
 * envía el backend (validación 422 o rechazo 404/409) y, si no hay, el texto alternativo.
 */
export function mensajeDeError(error: unknown, alternativo: string): string {
  if (!(error instanceof HttpErrorResponse)) return alternativo;
  if (error.status === 0) return 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.';
  if (error.status === 401) return 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.';
  if (error.status === 403) return 'Tu rol no tiene permiso para realizar esta acción.';

  const cuerpo = error.error as { message?: unknown; errors?: Record<string, string[]> } | null;
  const validaciones = cuerpo?.errors ? Object.values(cuerpo.errors).flat().filter(Boolean) : [];
  if (validaciones.length) return validaciones.join(' ');
  return typeof cuerpo?.message === 'string' && cuerpo.message ? cuerpo.message : alternativo;
}
