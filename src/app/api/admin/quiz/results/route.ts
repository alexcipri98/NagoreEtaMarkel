import { requireAdmin } from "@/server/auth";
import { COL } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";
import { buildLeaderboard } from "@/server/quiz";

export const GET = route(async (request) => {
  await requireAdmin(request);
  return { entries: await buildLeaderboard(adminDb()) };
});

export const DELETE = route(async (request) => {
  await requireAdmin(request);
  const db = adminDb();
  const [results, starts] = await Promise.all([db.collection(COL.results).get(), db.collection(COL.starts).get()]);
  const docs = [...results.docs, ...starts.docs];
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return { deleted: results.size };
});
