import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { ANECDOTE_MIN_INTERVAL_MS, COL, getGuestInTx, getSettings, serializeAnecdote } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route, str } from "@/server/http";
import { validateAnecdote } from "@/lib/validation";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const text = str((await readJson(request)).text).trim();
  const error = validateAnecdote(text);
  if (error) throw new HttpError(400, error);

  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.anecdotesOpen) throw new HttpError(403, "El buzón de anécdotas está cerrado ahora mismo.");

  const ref = db.collection(COL.anecdotes).doc();
  const data = await db.runTransaction(async (tx) => {
    const guest = await getGuestInTx(tx, db, uid);
    if (guest.anecdoteCount >= settings.maxAnecdotesPerGuest)
      throw new HttpError(409, `Ya has publicado ${settings.maxAnecdotesPerGuest} anécdotas. ¡Deja algo para los demás!`);
    if (Date.now() - guest.lastAnecdoteAt < ANECDOTE_MIN_INTERVAL_MS)
      throw new HttpError(429, "Respira un momento: espera unos segundos antes de publicar otra.");
    const now = Timestamp.now();
    const doc = {
      authorId: uid,
      authorName: guest.displayName,
      text,
      createdAt: now,
      voteCount: 0,
      status: settings.anecdoteModeration === "pre" ? "pending" : "published",
    };
    tx.create(ref, doc);
    tx.update(db.collection(COL.guests).doc(uid), {
      anecdoteCount: FieldValue.increment(1),
      lastAnecdoteAt: now,
      lastActiveAt: now,
    });
    return doc;
  });
  return serializeAnecdote(ref.id, data);
});
