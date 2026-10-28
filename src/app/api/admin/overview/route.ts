import { requireAdmin } from "@/server/auth";
import { COL, getQuestions, getSettings, serializeAnecdote, serializePhoto, statsRef } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";

export const GET = route(async (request) => {
  await requireAdmin(request);
  const db = adminDb();
  const [settings, questions, anecdotes, photos, guests, results, stats] = await Promise.all([
    getSettings(db, true),
    getQuestions(db, true),
    db.collection(COL.anecdotes).orderBy("createdAt", "desc").limit(300).get(),
    db.collection(COL.photos).orderBy("createdAt", "desc").limit(200).get(),
    db.collection(COL.guests).count().get(),
    db.collection(COL.results).count().get(),
    statsRef(db).get(),
  ]);
  return {
    settings,
    questions,
    anecdotes: anecdotes.docs.map((d) => serializeAnecdote(d.id, d.data())),
    photos: photos.docs.map((d) => serializePhoto(d.id, d.data())),
    stats: {
      guests: guests.data().count,
      quizResults: results.data().count,
      photos: Number(stats.get("photoCount") ?? 0),
    },
  };
});
