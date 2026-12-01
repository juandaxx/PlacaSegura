import { Injectable } from '@angular/core';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import { binarizar, estirarContraste, grises, umbralOtsu, zonaAmarilla } from './plate-image';
import { elegirLectura, leerPlaca, palabrasDeTsv, type LecturaPlaca } from './plate-ocr-text';

export interface PlateRead { readonly placa: string; readonly confianza: number; }

/** Fotogramas que se leen como máximo; si uno sale con confianza alta, no se leen más. */
const FOTOGRAMAS = 3;
const PAUSA_ENTRE_FOTOGRAMAS_MS = 150;
const CONFIANZA_SUFICIENTE = 0.9;
/** Altura a la que se lleva la placa antes del OCR (Tesseract lee mejor caracteres grandes). */
const ALTO_OBJETIVO = 240;
const MARGEN_BLANCO = 0.15;
/**
 * Si Tesseract falla al iniciar (por ejemplo, sin el archivo de idioma), su promesa nunca termina
 * y el botón quedaría en "Leyendo placa…". Con estos límites la lectura falla y se puede reintentar.
 */
const LIMITE_CARGA_MS = 30_000;
const LIMITE_LECTURA_MS = 15_000;

/**
 * OCR local: los cuadros de cámara nunca salen del navegador.
 *
 * Por cada fotograma recorta el recuadro guía, ubica la placa por su color amarillo, la pasa a
 * blanco y negro y la lee con Tesseract. El texto se normaliza contra el formato de la placa
 * (plate-ocr-text.ts) y entre fotogramas gana la placa que más se repite.
 */
@Injectable({ providedIn: 'root' })
export class PlateOcrService {
  private workerPromise?: Promise<Worker>;

  /** Carga el motor y el idioma antes de la primera lectura (unos 3 MB). */
  preparar(): void {
    this.worker().catch(() => undefined);
  }

  async read(video: HTMLVideoElement, box: { x: number; y: number; width: number; height: number }): Promise<PlateRead | null> {
    if (!video.videoWidth || !video.videoHeight) throw new Error('La cámara aún no entrega imagen.');
    const worker = await this.worker();

    const lecturas: LecturaPlaca[] = [];
    try {
      for (let i = 0; i < FOTOGRAMAS; i++) {
        if (i > 0) await esperar(PAUSA_ENTRE_FOTOGRAMAS_MS);
        const lectura = await this.leerFotograma(worker, prepararImagen(video, box));
        if (lectura) {
          lecturas.push(lectura);
          if (lectura.confianza >= CONFIANZA_SUFICIENTE) break;
        }
      }
    } catch (error) {
      // Un motor que dejó de responder no se reutiliza: el próximo intento carga uno nuevo.
      this.workerPromise = undefined;
      void worker.terminate().catch(() => undefined);
      throw error;
    }
    return elegirLectura(lecturas);
  }

  /** Primero como bloque (separa la placa del nombre de la ciudad); si no hay placa, como una sola línea. */
  private async leerFotograma(worker: Worker, imagen: HTMLCanvasElement): Promise<LecturaPlaca | null> {
    for (const modo of [PSM.SINGLE_BLOCK, PSM.SINGLE_LINE]) {
      await conLimite(worker.setParameters({ tessedit_pageseg_mode: modo }), LIMITE_LECTURA_MS, 'El OCR no respondió.');
      const { data } = await conLimite(worker.recognize(imagen, {}, { text: false, tsv: true }), LIMITE_LECTURA_MS, 'El OCR no respondió.');
      const lectura = leerPlaca(palabrasDeTsv(data.tsv));
      if (lectura) return lectura;
    }
    return null;
  }

  private worker(): Promise<Worker> {
    return this.workerPromise ??= conLimite(this.crearWorker(), LIMITE_CARGA_MS, 'El OCR no terminó de cargar.')
      .catch(error => {
        this.workerPromise = undefined;
        throw error;
      });
  }

  private crearWorker(): Promise<Worker> {
    return createWorker('eng', 1, {
      workerPath: '/assets/tesseract/worker.min.js',
      corePath: '/assets/tesseract/',
      langPath: '/assets/tesseract/lang',
      gzip: true,
      logger: () => undefined,
    }).then(async worker => {
      // Sin lista de caracteres permitidos: con ella, el motor LSTM devuelve confianza 0 en todo.
      // Los caracteres que no son de placa se descartan al normalizar.
      await worker.setParameters({ tessedit_char_whitelist: '', preserve_interword_spaces: '0' });
      return worker;
    });
  }
}

/** Rechaza si la promesa no termina a tiempo. */
function conLimite<T>(promesa: Promise<T>, ms: number, mensaje: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const reloj = setTimeout(() => reject(new Error(mensaje)), ms);
    promesa.then(
      valor => { clearTimeout(reloj); resolve(valor); },
      error => { clearTimeout(reloj); reject(error); },
    );
  });
}

/**
 * Recorta del video lo que se ve dentro del recuadro guía (el video se muestra con object-cover),
 * ubica la placa amarilla, la amplía y la deja en blanco y negro con un margen blanco.
 */
function prepararImagen(video: HTMLVideoElement, box: { x: number; y: number; width: number; height: number }): HTMLCanvasElement {
  const rect = video.getBoundingClientRect();
  const scale = Math.max(rect.width / video.videoWidth, rect.height / video.videoHeight);
  const offsetX = (video.videoWidth * scale - rect.width) / 2;
  const offsetY = (video.videoHeight * scale - rect.height) / 2;
  const sx = Math.max(0, Math.round((box.x / 100 * rect.width + offsetX) / scale));
  const sy = Math.max(0, Math.round((box.y / 100 * rect.height + offsetY) / scale));
  const sw = Math.min(video.videoWidth - sx, Math.round(box.width / 100 * rect.width / scale));
  const sh = Math.min(video.videoHeight - sy, Math.round(box.height / 100 * rect.height / scale));

  const recorte = lienzo(sw, sh);
  recorte.contexto.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
  const placaAmarilla = zonaAmarilla(recorte.contexto.getImageData(0, 0, sw, sh).data, sw, sh);
  const zona = placaAmarilla ?? { x: 0, y: 0, ancho: sw, alto: sh };

  const factor = Math.min(4, Math.max(1, ALTO_OBJETIVO / zona.alto));
  const ancho = Math.round(zona.ancho * factor);
  const alto = Math.round(zona.alto * factor);
  const ampliada = lienzo(ancho, alto);
  ampliada.contexto.imageSmoothingQuality = 'high';
  ampliada.contexto.drawImage(recorte.canvas, zona.x, zona.y, zona.ancho, zona.alto, 0, 0, ancho, alto);

  const pixeles = ampliada.contexto.getImageData(0, 0, ancho, alto);
  const gris = grises(pixeles.data);
  // Dentro de la placa amarilla, Otsu separa bien los caracteres; sin ella, solo se estira el contraste.
  const final = placaAmarilla ? binarizar(gris, umbralOtsu(gris)) : estirarContraste(gris);
  for (let p = 0, i = 0; p < final.length; p++, i += 4) {
    pixeles.data[i] = pixeles.data[i + 1] = pixeles.data[i + 2] = final[p];
    pixeles.data[i + 3] = 255;
  }

  const margen = Math.round(alto * MARGEN_BLANCO);
  const salida = lienzo(ancho + 2 * margen, alto + 2 * margen);
  salida.contexto.fillStyle = '#fff';
  salida.contexto.fillRect(0, 0, salida.canvas.width, salida.canvas.height);
  salida.contexto.putImageData(pixeles, margen, margen);
  return salida.canvas;
}

function lienzo(ancho: number, alto: number): { canvas: HTMLCanvasElement; contexto: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const contexto = canvas.getContext('2d', { willReadFrequently: true });
  if (!contexto) throw new Error('No fue posible preparar la imagen de la cámara.');
  return { canvas, contexto };
}

function esperar(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
