import { requireAdmin } from "@/server/auth";
import { COL, clearQuestionsCache } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";
import { validateQuestion } from "@/lib/validation";

export const POST = route(async (request) => {
  await requireAdmin(request);
  const { value, error } = validateQuestion(await readJson(request));
  if (!value) throw new HttpError(400, error!);
  const ref = await adminDb().collection(COL.questions).add(value);
  clearQuestionsCache();
  return { id: ref.id, ...value };
});
