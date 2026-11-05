import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, DEDICATION_MIN_INTERVAL_MS, getGuestInTx, getSettings, serializeDedication } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route, str } from "@/server/http";
import { validateDedication } from "@/lib/validation";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const text = str((await readJson(request)).text).trim();
  const error = validateDedication(text);
  if (error) throw new HttpError(400, error);

  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.dedicationsOpen) throw new HttpError(403, "El libro de dedicatorias está cerrado ahora mismo.");

  const ref = db.collection(COL.dedications).doc();
  const data = await db.runTransaction(async (tx) => {
    const guest = await getGuestInTx(tx, db, uid);
    if (guest.dedicationCount >= settings.maxDedicationsPerGuest)
      throw new HttpError(409, `Ya has escrito ${settings.maxDedicationsPerGuest} dedicatorias. ¡Gracias por tanto cariño!`);
    if (Date.now() - guest.lastDedicationAt < DEDICATION_MIN_INTERVAL_MS)
      throw new HttpError(429, "Respira un momento: espera unos segundos antes de escribir otra.");
    const now = Timestamp.now();
    const doc = {
      authorId: uid,
      authorName: guest.displayName,
      text,
      createdAt: now,
      status: settings.dedicationModeration === "pre" ? "pending" : "published",
    };
    tx.create(ref, doc);
    tx.update(db.collection(COL.guests).doc(uid), {
      dedicationCount: FieldValue.increment(1),
      lastDedicationAt: now,
      lastActiveAt: now,
    });
    return doc;
  });
  return serializeDedication(ref.id, data);
});
