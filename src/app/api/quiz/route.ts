import { requireUser } from "@/server/auth";
import { getQuestions, getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";
import { getStoredResult } from "@/server/quiz";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);
  const db = adminDb();
  const [settings, all] = await Promise.all([getSettings(db), getQuestions(db)]);
  const questions = all.filter((q) => q.active);
  const result = await getStoredResult(db, uid, questions, settings);
  return {
    open: settings.quizOpen,
    leaderboard: settings.quizShowLeaderboard,
    questions: settings.quizOpen
      ? questions.map(({ id, text, options, category, order }) => ({ id, text, options, category, order }))
      : [],
    result,
  };
});
