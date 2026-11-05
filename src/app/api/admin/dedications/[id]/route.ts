import { requireAdmin } from "@/server/auth";
import { updateDedication } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const { status } = await readJson(request);
  if (status !== "published" && status !== "pending" && status !== "hidden") throw new HttpError(400, "Estado no válido.");
  await updateDedication(adminDb(), id, { status });
});

export const DELETE = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  await updateDedication(adminDb(), id, "delete");
});
