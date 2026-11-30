<?php

namespace App\Exceptions;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Respuestas de error de la API: siempre JSON {"message": "..."} y en espanol,
 * en lugar de los mensajes predeterminados del framework ("Not Found",
 * "Too Many Attempts.", "Server Error"...). Si el codigo lanzo el error con un
 * mensaje propio (por ejemplo abort(404, 'La sede 9 no existe.')), se conserva.
 *
 * Las validaciones (422) siguen el formato de Laravel {"message", "errors"};
 * sus textos salen de lang/es/validation.php.
 */
final class ErroresApi
{
    /**
     * Mensaje por codigo HTTP cuando el error no trae uno propio.
     */
    public const MENSAJES = [
        400 => 'La solicitud no es válida.',
        401 => 'No autenticado. Inicia sesión y envía el token en el encabezado Authorization: Bearer.',
        403 => 'No tienes permisos para realizar esta acción.',
        404 => 'El recurso solicitado no existe.',
        405 => 'El método HTTP no está permitido en esta ruta.',
        413 => 'La solicitud es demasiado grande.',
        415 => 'El tipo de contenido no es válido; envía JSON.',
        429 => 'Demasiados intentos. Espera un minuto e intenta de nuevo.',
        500 => 'Ocurrió un error inesperado en el servidor. Intenta de nuevo.',
        503 => 'El servicio no está disponible en este momento. Intenta más tarde.',
    ];

    private const MENSAJE_GENERICO = 'No se pudo completar la solicitud.';

    /**
     * Mensajes en ingles que el framework pone por defecto; se reemplazan.
     */
    private const MENSAJES_DEL_FRAMEWORK = [
        '/^The route .+ could not be found\.$/',
        '/^The [A-Z]+ method is not supported for route .+\./',
        '/^No query results for model/',
        '/^Too Many Attempts\.$/',
        '/^This action is unauthorized\.$/',
        '/^Unauthenticated\.$/',
        '/^Unauthorized\.?$/',
        '/^Forbidden\.?$/',
        '/^Not Found\.?$/',
        '/^Server Error\.?$/',
        '/^Service Unavailable\.?$/',
    ];

    /**
     * Respuesta JSON para un error de la API, o null para que Laravel siga con su manejo
     * (validaciones, rutas web y errores 500 en modo depuracion).
     */
    public static function responder(Throwable $error, Request $request): ?JsonResponse
    {
        if (! $request->is('api/*') || $error instanceof ValidationException || $error instanceof HttpResponseException) {
            return null;
        }

        if ($error instanceof AuthenticationException) {
            return self::json(401, self::MENSAJES[401]);
        }

        if ($error instanceof HttpExceptionInterface) {
            $estado = $error->getStatusCode();

            return self::json($estado, self::mensajePropio($error) ?? self::MENSAJES[$estado] ?? self::MENSAJE_GENERICO, $error->getHeaders());
        }

        // En modo depuracion Laravel muestra el detalle del error, util al desarrollar.
        if (config('app.debug')) {
            return null;
        }

        return self::json(500, self::MENSAJES[500]);
    }

    private static function mensajePropio(HttpExceptionInterface $error): ?string
    {
        $mensaje = trim($error->getMessage());

        if ($mensaje === '' || $error->getPrevious() instanceof ModelNotFoundException) {
            return null;
        }

        foreach (self::MENSAJES_DEL_FRAMEWORK as $patron) {
            if (preg_match($patron, $mensaje) === 1) {
                return null;
            }
        }

        return $mensaje;
    }

    /**
     * @param  array<string, string>  $encabezados
     */
    private static function json(int $estado, string $mensaje, array $encabezados = []): JsonResponse
    {
        return response()->json(['message' => $mensaje], $estado, $encabezados);
    }
}
