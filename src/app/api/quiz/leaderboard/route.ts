import { requireUser } from "@/server/auth";
import { getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, route } from "@/server/http";
import { buildLeaderboard } from "@/server/quiz";

export const GET = route(async (request) => {
  const { uid } = await requireUser(request);
  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.quizShowLeaderboard) throw new HttpError(403, "La clasificación del quiz no está publicada.");
  return { entries: await buildLeaderboard(db, uid) };
});
