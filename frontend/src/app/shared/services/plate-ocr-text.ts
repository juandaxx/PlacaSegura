/**
 * Convierte lo que devuelve Tesseract en una placa colombiana.
 *
 * El OCR confunde letras y números parecidos (0/O, 1/I, 8/B, 5/S, 2/Z). Como el formato de la
 * placa dice qué va en cada posición (AAA123 carro, AAA12A moto), se corrige cada carácter según
 * la posición, tal como lo pide el documento de contexto (7.1). Cada corrección baja la confianza.
 */

/** Palabra reconocida por Tesseract (salida TSV). La confianza va de 0 a 1. */
export interface PalabraOcr { readonly texto: string; readonly confianza: number; readonly linea: string; }

export interface LecturaPlaca { readonly placa: string; readonly confianza: number; }

/** L = letra, D = dígito. Los mismos formatos que valida isValidColombianPlate. */
const FORMATOS = ['LLLDDD', 'LLLDDL'] as const;

/**
 * Una sola corrección por placa: con dos, textos como el nombre de la ciudad ("BOGOTA") ya
 * encajan como placa de moto ("BOG07A").
 */
const MAX_CORRECCIONES = 1;
const FACTOR_POR_CORRECCION = 0.9;

const DIGITO_A_LETRA: Readonly<Record<string, string>> = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
const LETRA_A_DIGITO: Readonly<Record<string, string>> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', T: '7', B: '8', A: '4' };

interface Caracter { readonly valor: string; readonly confianza: number; }

/** Palabras de la salida TSV de Tesseract (nivel 5), agrupadas por línea. */
export function palabrasDeTsv(tsv: string | null | undefined): PalabraOcr[] {
  return (tsv ?? '').split('\n')
    .map(fila => fila.split('\t'))
    .filter(col => col.length >= 12 && col[0] === '5' && col[11].trim() !== '' && Number(col[10]) >= 0)
    .map(col => ({ texto: col[11].trim(), confianza: Number(col[10]) / 100, linea: `${col[2]}-${col[3]}-${col[4]}` }));
}

/**
 * La placa más probable dentro de las palabras: busca, línea por línea, 6 caracteres seguidos que
 * encajen en un formato con el menor número de correcciones. Null si ninguna ventana encaja.
 */
export function leerPlaca(palabras: readonly PalabraOcr[]): LecturaPlaca | null {
  let mejor: LecturaPlaca | null = null;
  for (const caracteres of caracteresPorLinea(palabras)) {
    for (let inicio = 0; inicio + 6 <= caracteres.length; inicio++) {
      const ventana = caracteres.slice(inicio, inicio + 6);
      for (const formato of FORMATOS) {
        const lectura = encajar(ventana, formato);
        if (lectura && (!mejor || lectura.confianza > mejor.confianza)) mejor = lectura;
      }
    }
  }
  return mejor;
}

/**
 * Combina las lecturas de varios fotogramas: gana la placa que más se repite (y, si empatan, la de
 * mayor confianza). Si los fotogramas no coinciden, la confianza baja en la misma proporción.
 */
export function elegirLectura(lecturas: readonly LecturaPlaca[]): LecturaPlaca | null {
  if (!lecturas.length) return null;
  const porPlaca = new Map<string, LecturaPlaca[]>();
  for (const lectura of lecturas) porPlaca.set(lectura.placa, [...(porPlaca.get(lectura.placa) ?? []), lectura]);

  let ganadora: LecturaPlaca[] = [];
  for (const grupo of porPlaca.values()) {
    if (grupo.length > ganadora.length || (grupo.length === ganadora.length && mayorConfianza(grupo) > mayorConfianza(ganadora))) {
      ganadora = grupo;
    }
  }
  return { placa: ganadora[0].placa, confianza: redondear(mayorConfianza(ganadora) * ganadora.length / lecturas.length) };
}

function caracteresPorLinea(palabras: readonly PalabraOcr[]): Caracter[][] {
  const lineas = new Map<string, Caracter[]>();
  for (const palabra of palabras) {
    const caracteres = palabra.texto.toUpperCase().replace(/[^A-Z0-9]/g, '').split('')
      .map(valor => ({ valor, confianza: palabra.confianza }));
    lineas.set(palabra.linea, [...(lineas.get(palabra.linea) ?? []), ...caracteres]);
  }
  return [...lineas.values()];
}

function encajar(ventana: readonly Caracter[], formato: string): LecturaPlaca | null {
  let placa = '';
  let correcciones = 0;
  for (let i = 0; i < formato.length; i++) {
    const valor = ventana[i].valor;
    const esLetra = /[A-Z]/.test(valor);
    if (formato[i] === 'L') {
      if (esLetra) placa += valor;
      else if (DIGITO_A_LETRA[valor]) { placa += DIGITO_A_LETRA[valor]; correcciones++; }
      else return null;
    } else {
      if (!esLetra) placa += valor;
      else if (LETRA_A_DIGITO[valor]) { placa += LETRA_A_DIGITO[valor]; correcciones++; }
      else return null;
    }
  }
  if (correcciones > MAX_CORRECCIONES) return null;
  const promedio = ventana.reduce((suma, c) => suma + c.confianza, 0) / ventana.length;
  return { placa, confianza: redondear(promedio * FACTOR_POR_CORRECCION ** correcciones) };
}

function mayorConfianza(grupo: readonly LecturaPlaca[]): number {
  return grupo.reduce((mayor, l) => Math.max(mayor, l.confianza), 0);
}

function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}
