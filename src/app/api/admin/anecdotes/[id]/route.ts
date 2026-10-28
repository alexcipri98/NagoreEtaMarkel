import { requireAdmin } from "@/server/auth";
import { retireAnecdote } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, readJson, route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  const { status } = await readJson(request);
  if (status === "hidden") return retireAnecdote(adminDb(), id, "hide");
  if (status === "published" || status === "pending") return retireAnecdote(adminDb(), id, { status });
  throw new HttpError(400, "Estado no válido.");
});

export const DELETE = route<Ctx>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  await retireAnecdote(adminDb(), id, "delete");
});
