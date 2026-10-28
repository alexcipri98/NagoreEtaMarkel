import { requireAdmin } from "@/server/auth";
import { COL } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";

export const DELETE = route(async (request) => {
  await requireAdmin(request);
  const db = adminDb();
  const snap = await db.collection(COL.results).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return { deleted: snap.size };
});
