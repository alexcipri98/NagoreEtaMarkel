import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { CLOUDINARY_FOLDER, deliveryUrls, destroyAsset, inspectOriginal } from "@/server/cloudinary";
import { COL, MAX_STORED_PHOTO_BYTES, getGuestInTx, getSettings, serializePhoto, statsRef } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route, str } from "@/server/http";
import { isPhotoCategory, validateCaption } from "@/lib/validation";

function clampDimension(value: unknown) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 && n <= 10_000 ? n : 1000;
}

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const body = await readJson(request);
  const publicId = str(body.publicId);
  const prefix = `${CLOUDINARY_FOLDER}/${uid}/`;
  const photoId = publicId.slice(prefix.length);
  if (!publicId.startsWith(prefix) || !/^[a-f0-9]{24}$/.test(photoId)) throw new HttpError(400, "Referencia de foto no válida.");
  if (!isPhotoCategory(body.category)) throw new HttpError(400, "Elige una categoría para la foto.");
  const caption = str(body.caption).trim();
  const captionError = validateCaption(caption);
  if (captionError) throw new HttpError(400, captionError);

  const db = adminDb();
  const settings = await getSettings(db);
  const original = await inspectOriginal(publicId);
  if (!original) throw new HttpError(404, "No encontramos la foto subida. Vuelve a intentarlo.");
  if (original.bytes > MAX_STORED_PHOTO_BYTES || !original.contentType.startsWith("image/")) {
    await destroyAsset(publicId);
    throw new HttpError(413, "La foto no cumple los límites de tamaño o formato.");
  }

  const ref = db.collection(COL.photos).doc(photoId);
  try {
    const doc = await db.runTransaction(async (tx) => {
      const guest = await getGuestInTx(tx, db, uid);
      if (guest.photoCount >= settings.maxPhotosPerGuest)
        throw new HttpError(409, `Ya has compartido ${settings.maxPhotosPerGuest} fotos, el máximo por invitado.`);
      const data = {
        authorId: uid,
        authorName: guest.displayName,
        category: body.category,
        caption,
        createdAt: Timestamp.now(),
        width: clampDimension(body.width),
        height: clampDimension(body.height),
        bytes: original.bytes,
        publicId,
        ...deliveryUrls(publicId),
        status: "visible",
      };
      tx.create(ref, data);
      tx.update(db.collection(COL.guests).doc(uid), {
        photoCount: FieldValue.increment(1),
        lastActiveAt: FieldValue.serverTimestamp(),
      });
      tx.set(statsRef(db), { photoCount: FieldValue.increment(1) }, { merge: true });
      return data;
    });
    return serializePhoto(ref.id, doc);
  } catch (error) {
    if (error instanceof HttpError && error.status === 409) await destroyAsset(publicId).catch(() => undefined);
    if ((error as { code?: number }).code === 6) throw new HttpError(409, "Esta foto ya estaba registrada.");
    throw error;
  }
});
