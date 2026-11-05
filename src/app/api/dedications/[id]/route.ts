import { requireUser } from "@/server/auth";
import { updateDedication } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (request, { params }) => {
  const { uid } = await requireUser(request);
  const { id } = await params;
  await updateDedication(adminDb(), id, "delete", uid);
});
