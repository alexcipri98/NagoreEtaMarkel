import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import type { AppSettings, QuizQuestion, QuizResult } from "@/lib/types";
import { gradeQuiz, type QuizAnswers } from "@/lib/quiz";
import { COL, toMillis } from "./data";

export function buildResult(
  questions: QuizQuestion[],
  answers: QuizAnswers,
  settings: AppSettings,
  createdAt: number,
  saved: boolean,
): QuizResult {
  const graded = gradeQuiz(questions, answers);
  return {
    score: graded.score,
    total: graded.total,
    percentage: graded.percentage,
    createdAt,
    saved,
    details: settings.quizRevealAnswers
      ? graded.details
      : graded.details.map(({ questionId, selectedIndex }) => ({ questionId, selectedIndex })),
  };
}

export async function getStoredResult(db: Firestore, uid: string, questions: QuizQuestion[], settings: AppSettings) {
  const snap = await db.collection(COL.results).doc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  const result = buildResult(questions, data.answers ?? {}, settings, toMillis(data.createdAt), true);
  return { ...result, score: Number(data.score), total: Number(data.total), percentage: Number(data.percentage) };
}
