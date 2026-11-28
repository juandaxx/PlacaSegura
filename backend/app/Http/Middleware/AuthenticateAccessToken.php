<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateAccessToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (!$token) {
            return response()->json(['message' => 'No autenticado.'], 401);
        }

        $record = DB::table('tokens_acceso')
            ->where('token_hash', hash('sha256', $token))
            ->where('expira_en', '>', now())
            ->first();

        $user = $record ? User::query()->where('activo', true)->find($record->usuario_id) : null;
        if (!$user) {
            return response()->json(['message' => 'Sesión inválida o vencida.'], 401);
        }

        $request->setUserResolver(static fn () => $user);
        $request->attributes->set('access_token_id', $record->id);

        return $next($request);
    }
}
