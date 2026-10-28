import { LIMITS } from "../validation";

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if ("createImageBitmap" in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("No hemos podido leer esta imagen. Prueba con otra o hazle una captura.");
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo comprimir la imagen."))), "image/jpeg", quality),
  );
}

export async function compressImage(
  file: Blob,
  { maxDimension = LIMITS.maxPhotoDimension, targetBytes = LIMITS.targetPhotoBytes } = {},
): Promise<CompressedImage> {
  const image = await decode(file);
  try {
    let dimension = maxDimension;
    let best: CompressedImage | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(1, dimension / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image.source, 0, 0, width, height);
      for (const quality of [0.82, 0.74, 0.66, 0.58]) {
        const blob = await toBlob(canvas, quality);
        if (!best || blob.size < best.blob.size) best = { blob, width, height };
        if (blob.size <= targetBytes) return { blob, width, height };
      }
      dimension = Math.round(dimension * 0.8);
    }
    return best!;
  } finally {
    image.close();
  }
}
