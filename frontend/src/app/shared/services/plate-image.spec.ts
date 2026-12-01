import { binarizar, esAmarillo, estirarContraste, grises, umbralOtsu, zonaAmarilla } from './plate-image';

type Rgb = readonly [number, number, number];

const GRIS: Rgb = [90, 95, 100];
const AMARILLO: Rgb = [245, 196, 0];

/** Imagen RGBA de un color con un rectángulo de otro. */
function imagen(ancho: number, alto: number, fondo: Rgb, rect?: { x0: number; y0: number; x1: number; y1: number; color: Rgb }): Uint8ClampedArray {
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const dentro = rect && x >= rect.x0 && x < rect.x1 && y >= rect.y0 && y < rect.y1;
      const [r, g, b] = dentro ? rect.color : fondo;
      datos.set([r, g, b, 255], (y * ancho + x) * 4);
    }
  }
  return datos;
}

describe('esAmarillo', () => {
  it('reconoce el amarillo de la placa aun con poca luz', () => {
    expect(esAmarillo(...AMARILLO)).toBe(true);
    expect(esAmarillo(159, 127, 0)).toBe(true);
  });

  it('no confunde gris, negro, blanco ni café', () => {
    expect(esAmarillo(...GRIS)).toBe(false);
    expect(esAmarillo(15, 15, 15)).toBe(false);
    expect(esAmarillo(250, 250, 250)).toBe(false);
    expect(esAmarillo(150, 100, 70)).toBe(false);
  });
});

describe('zonaAmarilla', () => {
  it('ubica la placa dentro del recorte y quita el marco', () => {
    const datos = imagen(100, 40, GRIS, { x0: 20, y0: 10, x1: 80, y1: 30, color: AMARILLO });

    expect(zonaAmarilla(datos, 100, 40)).toEqual({ x: 22, y: 11, ancho: 56, alto: 18 });
  });

  it('sin una placa amarilla clara devuelve null', () => {
    expect(zonaAmarilla(imagen(100, 40, GRIS), 100, 40)).toBeNull();
    const pequena = imagen(100, 40, GRIS, { x0: 10, y0: 10, x1: 20, y1: 15, color: AMARILLO });
    expect(zonaAmarilla(pequena, 100, 40)).toBeNull();
  });
});

describe('grises, umbral y binarizado', () => {
  it('pasa a gris con la luminancia', () => {
    expect([...grises(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, ...AMARILLO, 255]))]).toEqual([255, 0, 188]);
  });

  it('Otsu separa los caracteres oscuros del fondo claro', () => {
    const valores = new Uint8ClampedArray([...new Array(60).fill(200), ...new Array(40).fill(30)]);
    const umbral = umbralOtsu(valores);

    expect(umbral).toBeGreaterThanOrEqual(30);
    expect(umbral).toBeLessThan(200);
    expect([...binarizar(new Uint8ClampedArray([200, 30, 120]), umbral)].slice(0, 2)).toEqual([255, 0]);
  });

  it('estira el contraste al rango completo', () => {
    expect([...estirarContraste(new Uint8ClampedArray([100, 150, 200]))]).toEqual([0, 128, 255]);
    expect([...estirarContraste(new Uint8ClampedArray([90, 90]))]).toEqual([90, 90]);
  });
});
