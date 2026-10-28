import { requireUser } from "@/server/auth";
import { destroyAsset } from "@/server/cloudinary";
import { removePhotoRecord } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (request, { params }) => {
  const { uid } = await requireUser(request);
  const { id } = await params;
  const record = await removePhotoRecord(adminDb(), id, uid);
  await destroyAsset(record.publicId);
  await record.commit();
});
