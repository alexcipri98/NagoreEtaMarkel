import { requireAdmin } from "@/server/auth";
import { originalUrl } from "@/server/cloudinary";
import { COL, toMillis } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";

export const GET = route(async (request) => {
  await requireAdmin(request);
  const db = adminDb();
  const snap = await db.collection(COL.photos).orderBy("createdAt", "asc").limit(6000).get();
  const photos = snap.docs
    .map((d) => {
      const p = d.data();
      return {
        id: d.id,
        authorName: String(p.authorName ?? "Invitado"),
        category: String(p.category ?? "boda"),
        createdAt: toMillis(p.createdAt),
        bytes: Number(p.bytes ?? 0),
        status: String(p.status ?? ""),
        url: p.publicId ? originalUrl(String(p.publicId)) : String(p.fullUrl ?? ""),
      };
    })
    .filter((p) => p.url);
  return { photos };
});
