import { requireAdmin } from "@/server/auth";
import { COL, clearQuestionsCache } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";
import { validateQuestion } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const { value, error } = validateQuestion(await readJson(request));
  if (!value) throw new HttpError(400, error!);
  const ref = adminDb().collection(COL.questions).doc(id);
  if (!(await ref.get()).exists) throw new HttpError(404, "Esa pregunta ya no existe.");
  await ref.set(value);
  clearQuestionsCache();
  return { id, ...value };
});

export const PATCH = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const body = await readJson(request);
  const patch: { active?: boolean; order?: number } = {};
  if (typeof body.active === "boolean") patch.active = body.active;
  if (Number.isInteger(body.order)) patch.order = body.order as number;
  if (!Object.keys(patch).length) throw new HttpError(400, "Nada que actualizar.");
  const ref = adminDb().collection(COL.questions).doc(id);
  if (!(await ref.get()).exists) throw new HttpError(404, "Esa pregunta ya no existe.");
  await ref.update(patch);
  clearQuestionsCache();
  return { id, ...patch };
});

export const DELETE = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  await adminDb().collection(COL.questions).doc(id).delete();
  clearQuestionsCache();
});
