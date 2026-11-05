import { FieldValue } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, getGuestInTx, getQuestions, getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";
import { buildResult, getStartedAt, getStoredResult } from "@/server/quiz";
import { sanitizeAnswers } from "@/lib/quiz";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const body = await readJson(request);
  const db = adminDb();
  const [settings, all, startedAt] = await Promise.all([getSettings(db), getQuestions(db), getStartedAt(db, uid)]);
  if (!settings.quizOpen) throw new HttpError(403, "El quiz está cerrado en este momento.");
  const questions = all.filter((q) => q.active);
  if (!questions.length) throw new HttpError(409, "Todavía no hay preguntas en el quiz.");
  if (startedAt === null) throw new HttpError(409, "Pulsa «Empezar el quiz» antes de entregar tus respuestas.");
  const answers = sanitizeAnswers(body.answers, questions.map((q) => q.id));
  const durationMs = Math.max(0, Date.now() - startedAt);
  const result = buildResult(questions, answers, settings, Date.now(), settings.quizSaveResults, durationMs);
  if (!settings.quizSaveResults) return result;

  const ref = db.collection(COL.results).doc(uid);
  const created = await db.runTransaction(async (tx) => {
    const guest = await getGuestInTx(tx, db, uid);
    if ((await tx.get(ref)).exists) return false;
    tx.create(ref, {
      uid,
      displayName: guest.displayName,
      answers,
      score: result.score,
      total: result.total,
      percentage: result.percentage,
      durationMs,
      createdAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
  if (!created) return { ...(await getStoredResult(db, uid, questions, settings)), alreadySubmitted: true };
  return result;
});
