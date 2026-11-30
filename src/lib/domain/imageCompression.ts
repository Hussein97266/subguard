export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

export interface ImageCompressionOptions {
  maxWidth?: number;
  maxBytes?: number;
}

const DEFAULT_MAX_WIDTH = 1200;
const DEFAULT_MAX_BYTES = 400 * 1024; // 400KB
const QUALITY_STEPS = [0.84, 0.72, 0.58, 0.45] as const;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function loadImageElement(src: string, timeoutMs = 3000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      reject(new Error("Image decode timed out."));
    }, timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Failed to decode image."));
    };
    img.src = src;
  });
}

/**
 * Compresses receipt images client-side via Canvas to max 1200px width and <400KB (WebP preferred, JPEG fallback).
 * Gracefully returns the original file when canvas rendering is unavailable (e.g. headless test environments).
 */
export async function compressReceiptImage(
  file: File,
  options: ImageCompressionOptions = {},
): Promise<CompressedImageResult> {
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Only image files are supported for receipts.");
  }

  const maxWidth = options.maxWidth ?? DEFAULT_MAX_WIDTH;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const fallbackMime = file.type || "image/jpeg";

  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return {
      blob: file,
      mimeType: fallbackMime,
      originalSize: file.size,
      compressedSize: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      blob: file,
      mimeType: fallbackMime,
      originalSize: file.size,
      compressedSize: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const sourceWidth = img.naturalWidth || img.width;
    const sourceHeight = img.naturalHeight || img.height;

    if (!sourceWidth || !sourceHeight) {
      return {
        blob: file,
        mimeType: fallbackMime,
        originalSize: file.size,
        compressedSize: file.size,
        width: 0,
        height: 0,
        wasCompressed: false,
      };
    }

    let scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
    let bestBlob: Blob | null = null;
    let bestWidth = Math.max(1, Math.round(sourceWidth * scale));
    let bestHeight = Math.max(1, Math.round(sourceHeight * scale));

    for (let pass = 0; pass < 3; pass += 1) {
      const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
      const targetHeight = Math.max(1, Math.round(sourceHeight * scale));
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      ctx.clearRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      for (const quality of QUALITY_STEPS) {
        const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
        const candidate =
          webpBlob && webpBlob.type === "image/webp"
            ? webpBlob
            : await canvasToBlob(canvas, "image/jpeg", quality);

        if (!candidate) {
          continue;
        }

        if (!bestBlob || candidate.size < bestBlob.size) {
          bestBlob = candidate;
          bestWidth = targetWidth;
          bestHeight = targetHeight;
        }

        if (candidate.size <= maxBytes) {
          return {
            blob: candidate,
            mimeType: candidate.type || "image/webp",
            originalSize: file.size,
            compressedSize: candidate.size,
            width: targetWidth,
            height: targetHeight,
            wasCompressed: true,
          };
        }
      }

      scale *= 0.78;
    }

    if (bestBlob && bestBlob.size < file.size) {
      return {
        blob: bestBlob,
        mimeType: bestBlob.type || "image/jpeg",
        originalSize: file.size,
        compressedSize: bestBlob.size,
        width: bestWidth,
        height: bestHeight,
        wasCompressed: true,
      };
    }

    return {
      blob: file,
      mimeType: fallbackMime,
      originalSize: file.size,
      compressedSize: file.size,
      width: sourceWidth,
      height: sourceHeight,
      wasCompressed: false,
    };
  } catch {
    return {
      blob: file,
      mimeType: fallbackMime,
      originalSize: file.size,
      compressedSize: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
