import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { CLOUDINARY_FOLDER, createUploadSignature, isCloudinaryConfigured } from "@/server/cloudinary";
import { COL, MAX_TOTAL_PHOTOS, SIGNATURE_RETRY_ALLOWANCE, getGuestInTx, getSettings, statsRef } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, route } from "@/server/http";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  if (!isCloudinaryConfigured()) throw new HttpError(503, "Las subidas de fotos todavía no están activadas.");
  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.uploadsOpen) throw new HttpError(403, "Las subidas están cerradas en este momento.");

  await db.runTransaction(async (tx) => {
    const guest = await getGuestInTx(tx, db, uid);
    const stats = await tx.get(statsRef(db));
    if (guest.photoCount >= settings.maxPhotosPerGuest)
      throw new HttpError(409, `Ya has compartido ${settings.maxPhotosPerGuest} fotos, el máximo por invitado.`);
    if (guest.signedCount >= settings.maxPhotosPerGuest + SIGNATURE_RETRY_ALLOWANCE)
      throw new HttpError(429, "Has agotado los intentos de subida. Avisa a los novios si crees que es un error.");
    if (Number(stats.get("photoCount") ?? 0) >= MAX_TOTAL_PHOTOS)
      throw new HttpError(409, "¡El álbum está lleno! Hemos alcanzado el máximo de fotos.");
    tx.update(db.collection(COL.guests).doc(uid), { signedCount: FieldValue.increment(1) });
  });

  const publicId = `${CLOUDINARY_FOLDER}/${uid}/${randomBytes(12).toString("hex")}`;
  return createUploadSignature(publicId);
});
