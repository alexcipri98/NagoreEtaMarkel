import { requireUser } from "@/server/auth";
import { COL, getSettings, toMillis } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, route } from "@/server/http";
import { rankBy } from "@/lib/ranking";
import type { QuizLeaderboardEntry } from "@/lib/types";

export const GET = route(async (request) => {
  await requireUser(request);
  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.quizShowLeaderboard) throw new HttpError(403, "La clasificación del quiz no está publicada.");
  const snap = await db.collection(COL.results).orderBy("score", "desc").limit(100).get();
  const rows = snap.docs.map((d) => ({
    displayName: String(d.get("displayName")),
    score: Number(d.get("score")),
    total: Number(d.get("total")),
    createdAt: toMillis(d.get("createdAt")),
  }));
  const entries: QuizLeaderboardEntry[] = rankBy(rows, (r) => r.score, (a, b) => a.createdAt - b.createdAt).map(
    ({ item, position, tied }) => ({ displayName: item.displayName, score: item.score, total: item.total, position, tied }),
  );
  return { entries };
});
