/**
 * On-device OCR for build-card screenshots. tesseract.js is loaded lazily
 * (dynamic import) and its worker/core/chi_tra language pack come from the
 * jsdelivr CDN on first use, then are cached by the browser. The image
 * never leaves the device.
 */

export interface OcrProgress {
  phase: "downloading" | "recognizing";
  percent: number;
}

type Worker = Awaited<ReturnType<typeof import("tesseract.js").createWorker>>;

let workerPromise: Promise<Worker> | null = null;
let progressHandler: ((progress: OcrProgress) => void) | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      return createWorker("chi_tra", OEM.LSTM_ONLY, {
        logger: (message) => {
          if (!progressHandler) return;
          progressHandler({
            phase: message.status === "recognizing text" ? "recognizing" : "downloading",
            percent: Math.round(message.progress * 100),
          });
        },
      });
    })();
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/**
 * Scale to a width Tesseract reads well, grayscale + contrast stretch, and
 * invert dark cards (mhn.quest) so text is dark on light.
 */
async function preprocess(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const targetWidth = Math.min(2000, Math.max(1200, bitmap.width * 2));
  const scale = targetWidth / bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data;
  let luminanceSum = 0;
  for (let i = 0; i < pixels.length; i += 16) {
    luminanceSum += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  }
  const mean = luminanceSum / (pixels.length / 16);
  const invert = mean < 110;
  for (let i = 0; i < pixels.length; i += 4) {
    let gray = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    if (invert) gray = 255 - gray;
    gray = Math.max(0, Math.min(255, (gray - 128) * 1.25 + 128));
    pixels[i] = pixels[i + 1] = pixels[i + 2] = gray;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export async function recognizeBuildCard(
  file: File,
  onProgress: (progress: OcrProgress) => void,
): Promise<string> {
  progressHandler = onProgress;
  try {
    const [worker, canvas] = await Promise.all([getWorker(), preprocess(file)]);
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    progressHandler = null;
  }
}
