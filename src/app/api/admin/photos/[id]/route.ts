import { requireAdmin } from "@/server/auth";
import { destroyAsset } from "@/server/cloudinary";
import { COL, removePhotoRecord } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const { status } = await readJson(request);
  if (status !== "visible" && status !== "hidden") throw new HttpError(400, "Estado no válido.");
  const ref = adminDb().collection(COL.photos).doc(id);
  if (!(await ref.get()).exists) throw new HttpError(404, "Esa foto ya no existe.");
  await ref.update({ status });
});

export const DELETE = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const record = await removePhotoRecord(adminDb(), id);
  await destroyAsset(record.publicId);
  await record.commit();
});
