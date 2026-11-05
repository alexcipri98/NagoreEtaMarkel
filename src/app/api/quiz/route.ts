import { requireUser } from "@/server/auth";
import { getQuestions, getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";
import { getStartedAt, getStoredResult, publicQuestions } from "@/server/quiz";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);
  const db = adminDb();
  const [settings, all, startedAt] = await Promise.all([getSettings(db), getQuestions(db), getStartedAt(db, uid)]);
  const questions = all.filter((q) => q.active);
  const result = await getStoredResult(db, uid, questions, settings);
  const playing = settings.quizOpen && startedAt !== null && !result;
  return {
    open: settings.quizOpen,
    leaderboard: settings.quizShowLeaderboard,
    questionCount: questions.length,
    questions: playing || result ? publicQuestions(questions) : [],
    elapsedMs: playing ? Date.now() - startedAt : null,
    result,
  };
});
