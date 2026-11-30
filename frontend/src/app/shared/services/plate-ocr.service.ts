import { Injectable } from '@angular/core';
import { createWorker, PSM, type Worker } from 'tesseract.js';

export interface PlateRead { readonly placa: string; readonly confianza: number; }

/** OCR local: los cuadros de cámara nunca salen del navegador. */
@Injectable({ providedIn: 'root' })
export class PlateOcrService {
  private workerPromise?: Promise<Worker>;

  async read(video: HTMLVideoElement, box: { x: number; y: number; width: number; height: number }): Promise<PlateRead | null> {
    if (!video.videoWidth || !video.videoHeight) throw new Error('La cámara aún no entrega imagen.');
    const worker = await (this.workerPromise ??= createWorker('eng', 1, {
      workerPath: '/assets/tesseract/worker.min.js',
      corePath: '/assets/tesseract/',
      langPath: '/assets/tesseract/',
      gzip: true,
      logger: () => undefined,
    }).catch(error => { this.workerPromise = undefined; throw error; }));
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      preserve_interword_spaces: '0',
    });

    // Recorta la guía verde y amplía el texto para mejorar el OCR de caracteres pequeños.
    const rect = video.getBoundingClientRect();
    const scale = Math.max(rect.width / video.videoWidth, rect.height / video.videoHeight);
    const offsetX = (video.videoWidth * scale - rect.width) / 2;
    const offsetY = (video.videoHeight * scale - rect.height) / 2;
    const sx = Math.max(0, Math.round((box.x / 100 * rect.width + offsetX) / scale));
    const sy = Math.max(0, Math.round((box.y / 100 * rect.height + offsetY) / scale));
    const sw = Math.min(video.videoWidth - sx, Math.round(box.width / 100 * rect.width / scale));
    const sh = Math.min(video.videoHeight - sy, Math.round(box.height / 100 * rect.height / scale));
    const canvas = document.createElement('canvas');
    canvas.width = sw * 3;
    canvas.height = sh * 3;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('No fue posible preparar la imagen de la cámara.');
    context.filter = 'grayscale(1) contrast(1.7) brightness(1.08)';
    context.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const { data } = await worker.recognize(canvas);
    const placa = data.text.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/[A-Z]{3}(?:[0-9]{3}|[0-9]{2}[A-Z])/g)?.[0];
    return placa ? { placa, confianza: Math.max(0, Math.min(1, data.confidence / 100)) } : null;
  }
}
