<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email', 'max:150'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();
        if (!$user || !$user->activo || !Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'Credenciales inválidas o usuario inactivo.'], 401);
        }

        $plainToken = Str::random(80);
        DB::table('tokens_acceso')->insert([
            'usuario_id' => $user->id,
            'token_hash' => hash('sha256', $plainToken),
            'expira_en' => now()->addHours(12),
            'created_at' => now(),
        ]);

        return response()->json([
            'token' => $plainToken,
            'user' => $this->userData($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->userData($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        DB::table('tokens_acceso')->where('id', $request->attributes->get('access_token_id'))->delete();

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    /** @return array{id: int, nombre: string, email: string, rol: string} */
    private function userData(User $user): array
    {
        return [
            'id' => $user->id,
            'nombre' => $user->nombre,
            'email' => $user->email,
            'rol' => $user->rol,
        ];
    }
}
