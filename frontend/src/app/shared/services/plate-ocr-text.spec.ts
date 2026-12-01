import { isValidColombianPlate } from '../../core/models/plate.validator';
import { elegirLectura, leerPlaca, palabrasDeTsv, PalabraOcr } from './plate-ocr-text';

/** Palabras de una misma línea. */
function linea(...palabras: Array<[string, number]>): PalabraOcr[] {
  return palabras.map(([texto, confianza]) => ({ texto, confianza, linea: '1-1-1' }));
}

describe('palabrasDeTsv', () => {
  it('toma las palabras (nivel 5) con su confianza y su línea', () => {
    const tsv = [
      '1\t1\t0\t0\t0\t0\t0\t0\t600\t200\t-1\t',
      '4\t1\t1\t1\t1\t0\t10\t10\t500\t90\t-1\t',
      '5\t1\t1\t1\t1\t1\t10\t10\t200\t90\t93\tKLM',
      '5\t1\t1\t1\t1\t2\t230\t10\t200\t90\t24\t908',
      '5\t1\t1\t1\t2\t1\t40\t120\t300\t30\t61\tMANIZALES',
      '5\t1\t1\t1\t2\t2\t40\t120\t300\t30\t-1\t ',
    ].join('\n');

    expect(palabrasDeTsv(tsv)).toEqual([
      { texto: 'KLM', confianza: 0.93, linea: '1-1-1' },
      { texto: '908', confianza: 0.24, linea: '1-1-1' },
      { texto: 'MANIZALES', confianza: 0.61, linea: '1-1-2' },
    ]);
  });

  it('sin TSV no hay palabras', () => {
    expect(palabrasDeTsv(null)).toEqual([]);
    expect(palabrasDeTsv('')).toEqual([]);
  });
});

describe('leerPlaca', () => {
  it('lee un carro y una moto con la confianza promedio de sus caracteres', () => {
    expect(leerPlaca(linea(['ABC', 0.96], ['123', 0.9]))).toEqual({ placa: 'ABC123', confianza: 0.93 });
    expect(leerPlaca(linea(['XYZ', 0.88], ['12A', 0.88]))).toEqual({ placa: 'XYZ12A', confianza: 0.88 });
  });

  it('corrige una confusión según la posición y baja la confianza', () => {
    // 0 en la zona de letras es O; 8 en la zona de letras es B; Z en la zona de números es 2.
    expect(leerPlaca(linea(['0BZ', 0.9], ['586', 0.9]))).toEqual({ placa: 'OBZ586', confianza: 0.81 });
    expect(leerPlaca(linea(['A8C', 0.9], ['123', 0.9]))?.placa).toBe('ABC123');
    expect(leerPlaca(linea(['ABC', 0.9], ['1Z3', 0.9]))?.placa).toBe('ABC123');
  });

  it('ignora el marco, las minúsculas y la puntuación', () => {
    expect(leerPlaca(linea(['|', 0.97], ['KLM', 0.95], ['908', 0.95], ['|', 0.97]))?.placa).toBe('KLM908');
    expect(leerPlaca(linea(['‘Wuv', 0.6], ['615.', 0.86]))?.placa).toBe('WUV615');
  });

  it('no mezcla la placa con el nombre de la ciudad de la línea de abajo', () => {
    const palabras: PalabraOcr[] = [
      { texto: 'HQD', confianza: 0.9, linea: '1-1-1' },
      { texto: '271', confianza: 0.9, linea: '1-1-1' },
      { texto: 'BOGOTA', confianza: 0.8, linea: '1-1-2' },
    ];
    expect(leerPlaca(palabras)?.placa).toBe('HQD271');
  });

  it('prefiere el formato que no necesita correcciones', () => {
    // Como moto encaja tal cual; como carro habría que cambiar la D por 0.
    expect(leerPlaca(linea(['FGH', 0.8], ['07D', 0.8]))?.placa).toBe('FGH07D');
  });

  it('descarta textos que necesitan más de una corrección, como el nombre de la ciudad', () => {
    expect(leerPlaca(linea(['BOGOTA', 0.9]))).toBeNull();
    expect(leerPlaca(linea(['A8C', 0.9], ['1Z3', 0.9]))).toBeNull();
    expect(leerPlaca(linea(['12', 0.9]))).toBeNull();
    expect(leerPlaca([])).toBeNull();
  });

  it('siempre devuelve una placa con formato válido', () => {
    for (const texto of ['0BZ586', 'A8C1Z3', 'XYZ12A', 'S5S5S5', 'OOO000']) {
      const lectura = leerPlaca(linea([texto, 0.9]));
      if (lectura) expect(isValidColombianPlate(lectura.placa)).toBe(true);
    }
  });
});

describe('elegirLectura', () => {
  it('gana la placa que más se repite y la confianza baja si los fotogramas no coinciden', () => {
    const lectura = elegirLectura([
      { placa: 'ABC123', confianza: 0.8 },
      { placa: 'ABC128', confianza: 0.9 },
      { placa: 'ABC123', confianza: 0.7 },
    ]);
    expect(lectura).toEqual({ placa: 'ABC123', confianza: 0.53 });
  });

  it('con un solo fotograma deja su lectura igual', () => {
    expect(elegirLectura([{ placa: 'KLM908', confianza: 0.95 }])).toEqual({ placa: 'KLM908', confianza: 0.95 });
  });

  it('si empatan, gana la de mayor confianza', () => {
    expect(elegirLectura([{ placa: 'ABC123', confianza: 0.6 }, { placa: 'ABC128', confianza: 0.9 }])?.placa).toBe('ABC128');
  });

  it('sin lecturas no hay placa', () => {
    expect(elegirLectura([])).toBeNull();
  });
});
