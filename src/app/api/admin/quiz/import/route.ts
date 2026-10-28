import { requireAdmin } from "@/server/auth";
import { COL, clearQuestionsCache } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";
import { validateQuestion } from "@/lib/validation";

const MAX_IMPORT = 100;

export const POST = route(async (request) => {
  await requireAdmin(request);
  const { questions } = await readJson(request, 200_000);
  if (!Array.isArray(questions) || !questions.length) throw new HttpError(400, "No hay preguntas que importar.");
  if (questions.length > MAX_IMPORT) throw new HttpError(400, `Importa como máximo ${MAX_IMPORT} preguntas a la vez.`);
  const values = questions.map((q, i) => {
    const { value, error } = validateQuestion(q);
    if (!value) throw new HttpError(400, `Pregunta ${i + 1}: ${error}`);
    return value;
  });
  const db = adminDb();
  const batch = db.batch();
  for (const value of values) batch.set(db.collection(COL.questions).doc(), value);
  await batch.commit();
  clearQuestionsCache();
  return { imported: values.length };
});
