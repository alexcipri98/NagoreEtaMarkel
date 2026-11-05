import { Timestamp } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, getGuestInTx, getQuestions, getSettings, toMillis } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, route } from "@/server/http";
import { publicQuestions } from "@/server/quiz";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const db = adminDb();
  const [settings, all] = await Promise.all([getSettings(db), getQuestions(db)]);
  if (!settings.quizOpen) throw new HttpError(403, "El quiz está cerrado en este momento.");
  const questions = all.filter((q) => q.active);
  if (!questions.length) throw new HttpError(409, "Todavía no hay preguntas en el quiz.");

  const ref = db.collection(COL.starts).doc(uid);
  const startedAt = await db.runTransaction(async (tx) => {
    await getGuestInTx(tx, db, uid);
    const snap = await tx.get(ref);
    if (snap.exists) return toMillis(snap.get("startedAt"));
    const now = Timestamp.now();
    tx.create(ref, { startedAt: now });
    return now.toMillis();
  });
  return { questions: publicQuestions(questions), elapsedMs: Date.now() - startedAt };
});
