import { FieldValue } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, toMillis } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route, str } from "@/server/http";
import { displayName, isGuestRelation, normalizeSpaces, validateGuest } from "@/lib/validation";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const body = await readJson(request);
  const firstName = normalizeSpaces(str(body.firstName));
  const lastName = normalizeSpaces(str(body.lastName));
  const { relation } = body;
  const errors = validateGuest(firstName, lastName);
  if (errors.firstName || errors.lastName) throw new HttpError(400, errors.firstName ?? errors.lastName!);
  if (!isGuestRelation(relation)) throw new HttpError(400, "Dinos qué relación tienes con los novios.");

  const db = adminDb();
  const ref = db.collection(COL.guests).doc(uid);
  const name = displayName(firstName, lastName);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.data();
    const unchanged = current?.displayName === name && current?.relation === relation;
    const recent = Date.now() - toMillis(current?.updatedAt) < 5_000;
    if (unchanged && recent) return;
    if (!unchanged && recent) throw new HttpError(429, "Espera unos segundos antes de volver a cambiar tu nombre.");
    tx.set(
      ref,
      {
        firstName,
        lastName,
        displayName: name,
        relation,
        updatedAt: FieldValue.serverTimestamp(),
        lastActiveAt: FieldValue.serverTimestamp(),
        ...(snap.exists
          ? {}
          : { createdAt: FieldValue.serverTimestamp(), photoCount: 0, dedicationCount: 0, signedCount: 0 }),
      },
      { merge: true },
    );
  });
  return { uid, displayName: name };
});
