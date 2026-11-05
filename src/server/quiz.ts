import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import type { AppSettings, PublicQuizQuestion, QuizLeaderboardEntry, QuizQuestion, QuizResult } from "@/lib/types";
import { compareQuizResults, gradeQuiz, type QuizAnswers } from "@/lib/quiz";
import { rankBy } from "@/lib/ranking";
import { COL, toMillis } from "./data";

export function publicQuestions(questions: QuizQuestion[]): PublicQuizQuestion[] {
  return questions.map(({ id, text, options, category, order }) => ({ id, text, options, category, order }));
}

export function buildResult(
  questions: QuizQuestion[],
  answers: QuizAnswers,
  settings: AppSettings,
  createdAt: number,
  saved: boolean,
  durationMs: number | null,
): QuizResult {
  const graded = gradeQuiz(questions, answers);
  return {
    score: graded.score,
    total: graded.total,
    percentage: graded.percentage,
    createdAt,
    saved,
    durationMs,
    details: settings.quizRevealAnswers
      ? graded.details
      : graded.details.map(({ questionId, selectedIndex }) => ({ questionId, selectedIndex })),
  };
}

function storedDuration(value: unknown) {
  return typeof value === "number" && value >= 0 ? value : null;
}

export async function getStoredResult(db: Firestore, uid: string, questions: QuizQuestion[], settings: AppSettings) {
  const snap = await db.collection(COL.results).doc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  const result = buildResult(questions, data.answers ?? {}, settings, toMillis(data.createdAt), true, storedDuration(data.durationMs));
  return { ...result, score: Number(data.score), total: Number(data.total), percentage: Number(data.percentage) };
}

export async function getStartedAt(db: Firestore, uid: string): Promise<number | null> {
  const snap = await db.collection(COL.starts).doc(uid).get();
  return snap.exists ? toMillis(snap.get("startedAt")) : null;
}

export async function buildLeaderboard(db: Firestore, uid?: string): Promise<QuizLeaderboardEntry[]> {
  const snap = await db.collection(COL.results).limit(500).get();
  const rows = snap.docs.map((d) => ({
    uid: d.id,
    displayName: String(d.get("displayName")),
    score: Number(d.get("score")),
    total: Number(d.get("total")),
    durationMs: storedDuration(d.get("durationMs")),
  }));
  return rankBy(rows, compareQuizResults).map(({ item, position, tied }) => ({
    displayName: item.displayName,
    score: item.score,
    total: item.total,
    durationMs: item.durationMs,
    position,
    tied,
    me: item.uid === uid,
  }));
}
