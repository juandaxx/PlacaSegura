/**
 * Preparación de la imagen de la placa para el OCR. Funciones puras sobre píxeles RGBA
 * (el formato de ImageData del canvas), para poder probarlas sin navegador.
 */

export interface Zona { readonly x: number; readonly y: number; readonly ancho: number; readonly alto: number; }

/** Fila o columna que cuenta como parte de la placa: al menos este porcentaje del máximo de amarillo. */
const PROPORCION_MINIMA = 0.3;
/** Si la zona amarilla ocupa menos que esto del recorte, no hay una placa amarilla clara. */
const AREA_MINIMA = 0.12;
/** Margen que se quita para dejar fuera el marco negro de la placa. */
const MARCO_X = 0.03;
const MARCO_Y = 0.06;

/** Amarillo de las placas colombianas: rojo y verde altos, azul bajo (también con poca luz). */
export function esAmarillo(r: number, g: number, b: number): boolean {
  const menor = Math.min(r, g);
  return menor > 70 && menor - b > 45;
}

/**
 * Caja de la placa dentro del recorte: las filas y columnas con suficiente amarillo, sin el marco.
 * Null si no hay una placa amarilla clara (por ejemplo, una placa de otro color).
 */
export function zonaAmarilla(rgba: Uint8ClampedArray, ancho: number, alto: number): Zona | null {
  const filas = new Array<number>(alto).fill(0);
  const columnas = new Array<number>(ancho).fill(0);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 4;
      if (esAmarillo(rgba[i], rgba[i + 1], rgba[i + 2])) { filas[y]++; columnas[x]++; }
    }
  }
  const rangoFilas = rango(filas);
  const rangoColumnas = rango(columnas);
  if (!rangoFilas || !rangoColumnas) return null;

  const [x0, x1] = rangoColumnas;
  const [y0, y1] = rangoFilas;
  if ((x1 - x0) * (y1 - y0) < AREA_MINIMA * ancho * alto) return null;
  const mx = Math.round((x1 - x0) * MARCO_X);
  const my = Math.round((y1 - y0) * MARCO_Y);
  return { x: x0 + mx, y: y0 + my, ancho: x1 - x0 - 2 * mx, alto: y1 - y0 - 2 * my };
}

/** Escala de grises (luminancia) de cada píxel. */
export function grises(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const salida = new Uint8ClampedArray(rgba.length / 4);
  for (let p = 0, i = 0; p < salida.length; p++, i += 4) {
    salida[p] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  }
  return salida;
}

/** Umbral de Otsu: el que mejor separa los caracteres oscuros del fondo claro. */
export function umbralOtsu(valores: Uint8ClampedArray): number {
  const histograma = new Array<number>(256).fill(0);
  for (const v of valores) histograma[v]++;
  const total = valores.length;
  const suma = histograma.reduce((acumulado, cantidad, nivel) => acumulado + nivel * cantidad, 0);

  let sumaFondo = 0;
  let pesoFondo = 0;
  let mejorVarianza = -1;
  let umbral = 127;
  for (let t = 0; t < 256; t++) {
    pesoFondo += histograma[t];
    if (!pesoFondo) continue;
    const pesoFrente = total - pesoFondo;
    if (!pesoFrente) break;
    sumaFondo += t * histograma[t];
    const diferencia = sumaFondo / pesoFondo - (suma - sumaFondo) / pesoFrente;
    const varianza = pesoFondo * pesoFrente * diferencia * diferencia;
    if (varianza > mejorVarianza) { mejorVarianza = varianza; umbral = t; }
  }
  return umbral;
}

/** Blanco y negro: lo que supera el umbral queda blanco (fondo) y el resto negro (caracteres). */
export function binarizar(valores: Uint8ClampedArray, umbral: number): Uint8ClampedArray {
  return valores.map(v => (v > umbral ? 255 : 0));
}

/** Estira el contraste al rango completo. Se usa cuando la placa no es amarilla. */
export function estirarContraste(valores: Uint8ClampedArray): Uint8ClampedArray {
  let menor = 255;
  let mayor = 0;
  for (const v of valores) { if (v < menor) menor = v; if (v > mayor) mayor = v; }
  if (mayor <= menor) return valores.slice();
  return valores.map(v => ((v - menor) * 255) / (mayor - menor));
}

/** Primer y último índice (exclusivo) cuyo valor alcanza la proporción mínima del máximo. */
function rango(conteos: readonly number[]): [number, number] | null {
  const maximo = conteos.reduce((m, v) => Math.max(m, v), 0);
  if (!maximo) return null;
  const minimo = PROPORCION_MINIMA * maximo;
  const inicio = conteos.findIndex(v => v > minimo);
  let fin = conteos.length - 1;
  while (fin > inicio && conteos[fin] <= minimo) fin--;
  return [inicio, fin + 1];
}
