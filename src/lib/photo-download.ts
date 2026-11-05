export interface ExportPhoto {
  id: string;
  authorName: string;
  category: string;
  createdAt: number;
  bytes: number;
  status: string;
  url: string;
}

export const ZIP_BATCH_MAX_BYTES = 90 * 1024 * 1024;
export const ZIP_BATCH_MAX_COUNT = 150;

export function planBatches(
  photos: ExportPhoto[],
  maxBytes = ZIP_BATCH_MAX_BYTES,
  maxCount = ZIP_BATCH_MAX_COUNT,
): ExportPhoto[][] {
  const batches: ExportPhoto[][] = [];
  let current: ExportPhoto[] = [];
  let bytes = 0;
  for (const photo of photos) {
    const size = Math.max(0, photo.bytes);
    if (current.length && (bytes + size > maxBytes || current.length >= maxCount)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(photo);
    bytes += size;
  }
  if (current.length) batches.push(current);
  return batches;
}

export function safeName(name: string): string {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || "invitado";
}

export function extForContentType(type: string): string {
  if (type.includes("png")) return "png";
  if (type.includes("webp")) return "webp";
  if (type.includes("gif")) return "gif";
  if (type.includes("avif")) return "avif";
  return "jpg";
}

function entryDate(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return "sin-fecha";
  return new Date(createdAt).toISOString().slice(0, 10);
}

export function entryPath(photo: ExportPhoto, index: number, ext: string): string {
  const folder = photo.category === "recuerdos" ? "recuerdos" : "boda";
  return `${folder}/${String(Math.max(0, index)).padStart(4, "0")}_${entryDate(photo.createdAt)}_${safeName(photo.authorName)}.${ext}`;
}

export function zipName(index: number, total: number): string {
  return total > 1 ? `fotos-nagore-y-markel-${index}-de-${total}.zip` : "fotos-nagore-y-markel.zip";
}
