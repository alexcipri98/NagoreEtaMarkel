import { FieldValue } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, getGuestInTx, getQuestions, getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";
import { buildResult, getStoredResult } from "@/server/quiz";
import { sanitizeAnswers } from "@/lib/quiz";

export const POST = route(async (request) => {
  const { uid } = await requireUser(request);
  const body = await readJson(request);
  const db = adminDb();
  const [settings, all] = await Promise.all([getSettings(db), getQuestions(db)]);
  if (!settings.quizOpen) throw new HttpError(403, "El quiz está cerrado en este momento.");
  const questions = all.filter((q) => q.active);
  if (!questions.length) throw new HttpError(409, "Todavía no hay preguntas en el quiz.");
  const answers = sanitizeAnswers(body.answers, questions.map((q) => q.id));
  const result = buildResult(questions, answers, settings, Date.now(), settings.quizSaveResults);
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
      createdAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
  if (!created) return { ...(await getStoredResult(db, uid, questions, settings)), alreadySubmitted: true };
  return result;
});
