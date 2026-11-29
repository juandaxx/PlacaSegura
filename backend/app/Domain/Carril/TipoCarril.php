<?php

namespace App\Domain\Carril;

/**
 * Sentido del carril: por uno de entrada solo se registran ingresos y por uno
 * de salida, solo salidas.
 */
enum TipoCarril: string
{
    case Entrada = 'entrada';
    case Salida = 'salida';
}
