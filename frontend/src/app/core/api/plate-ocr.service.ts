import { Injectable, signal } from '@angular/core';
import { createWorker, PSM, Worker } from 'tesseract.js';
import { isValidColombianPlate } from '../models/plate.validator';

export interface PlateReading { readonly placa: string; readonly confianza: number; }

@Injectable({ providedIn: 'root' })
export class PlateOcrService {
  readonly progress = signal(0);
  readonly status = signal('Preparando lector OCR…');
  readonly errorMessage = signal('');
  private workerPromise?: Promise<Worker>;

  async recognize(video: HTMLVideoElement): Promise<PlateReading | null> {
    if (!video.videoWidth || !video.videoHeight) return null;
    const worker = await this.worker();
    const image = this.plateRegion(video);
    try {
      const { data } = await worker.recognize(image);
      const placa = this.extractPlate(data.text);
      if (!placa) return null;

      return { placa, confianza: Math.max(0, Math.min(1, data.confidence / 100)) };
    } catch (error) {
      this.status.set('Falló el análisis OCR');
      this.errorMessage.set(error instanceof Error ? error.message : String(error));
      throw error;
    }
  }

  async terminate(): Promise<void> {
    const pending = this.workerPromise;
    this.workerPromise = undefined;
    if (pending) {
      try { await (await pending).terminate(); } catch { /* El worker puede fallar durante su inicialización. */ }
    }
  }

  private worker(): Promise<Worker> {
    if (!this.workerPromise) {
      this.progress.set(0);
      this.errorMessage.set('');
      this.status.set('Descargando e iniciando OCR…');
      this.workerPromise = createWorker('eng', 1, {
        workerPath: '/assets/tesseract/worker.min.js',
        corePath: '/assets/tesseract/core/tesseract-core-lstm.wasm.js',
        langPath: '/assets/tesseract/lang',
        workerBlobURL: false,
        logger: message => {
          this.progress.set(Math.round(message.progress * 100));
          this.status.set(message.status === 'recognizing text' ? 'Analizando placa…' : 'Preparando OCR…');
        },
      }).then(async worker => {
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_LINE,
          tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
        });
        this.status.set('Lector OCR listo');
        this.errorMessage.set('');
        this.progress.set(100);
        return worker;
      }).catch((error: unknown) => {
        this.workerPromise = undefined;
        this.status.set('No se pudo cargar el OCR');
        this.errorMessage.set(error instanceof Error ? error.message : String(error));
        throw error;
      });
    }
    return this.workerPromise;
  }

  private plateRegion(video: HTMLVideoElement): HTMLCanvasElement {
    // El recuadro visible en CameraPanel marca la misma región que se analiza.
    const sourceX = Math.round(video.videoWidth * 0.16);
    const sourceY = Math.round(video.videoHeight * 0.34);
    const sourceWidth = Math.round(video.videoWidth * 0.68);
    const sourceHeight = Math.round(video.videoHeight * 0.32);
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = sourceWidth * scale;
    canvas.height = sourceHeight * scale;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return canvas;

    context.filter = 'grayscale(1) contrast(1.6)';
    context.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
    context.filter = 'none';
    return canvas;
  }

  private extractPlate(text: string): string | null {
    const letras: Record<string, string> = { '0': 'O', '1': 'I', '5': 'S', '8': 'B' };
    const numeros: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8' };
    const compact = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (let start = 0; start <= compact.length - 6; start++) {
      const sample = compact.slice(start, start + 6);
      const letters = [...sample.slice(0, 3)].map(char => letras[char] ?? char).join('');
      const digits = [...sample.slice(3, 5)].map(char => numeros[char] ?? char).join('');
      const finalLetter = letras[sample[5]] ?? sample[5];
      const normalized = `${letters}${digits}${finalLetter}`;
      if (isValidColombianPlate(normalized)) return normalized;
    }
    return null;
  }
}
