import "server-only";
import { signParams } from "@/lib/cloudinary-signature";
import { HttpError } from "./http";

export const CLOUDINARY_TAG = "nagore-eta-markel";
export const CLOUDINARY_FOLDER = "nem";

function credentials() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new HttpError(503, "Las subidas de fotos todavía no están activadas.");
  }
  return { cloudName, apiKey, apiSecret };
}

export function isCloudinaryConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export function createUploadSignature(publicId: string) {
  const { cloudName, apiKey, apiSecret } = credentials();
  const params = {
    allowed_formats: "jpg,png,webp",
    overwrite: "false",
    public_id: publicId,
    tags: CLOUDINARY_TAG,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return { cloudName, apiKey, params, signature: signParams(params, apiSecret) };
}

export function originalUrl(publicId: string) {
  return `https://res.cloudinary.com/${credentials().cloudName}/image/upload/${publicId}`;
}

export function deliveryUrls(publicId: string) {
  const base = `https://res.cloudinary.com/${credentials().cloudName}/image/upload`;
  return {
    thumbUrl: `${base}/c_limit,w_480,h_720/f_auto,q_auto/${publicId}`,
    fullUrl: `${base}/c_limit,w_1600,h_1600/f_auto,q_auto/${publicId}`,
  };
}

export async function inspectOriginal(publicId: string) {
  const { cloudName } = credentials();
  const res = await fetch(`https://res.cloudinary.com/${cloudName}/image/upload/${publicId}`, {
    method: "HEAD",
    cache: "no-store",
  });
  if (!res.ok) return null;
  return {
    bytes: Number(res.headers.get("content-length") ?? 0),
    contentType: res.headers.get("content-type") ?? "",
  };
}

export async function destroyAsset(publicId: string) {
  const { cloudName, apiKey, apiSecret } = credentials();
  const params = { invalidate: "true", public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
  const body = new URLSearchParams({
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    api_key: apiKey,
    signature: signParams(params, apiSecret),
  });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body });
  const data = (await res.json().catch(() => ({}))) as { result?: string };
  if (!res.ok || (data.result !== "ok" && data.result !== "not found")) {
    throw new HttpError(502, "No hemos podido borrar el archivo en el almacenamiento de fotos.");
  }
}
