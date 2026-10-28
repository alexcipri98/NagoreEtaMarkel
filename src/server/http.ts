import "server-only";
import { unstable_rethrow } from "next/navigation";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Handler<C> = (request: Request, context: C) => Promise<unknown>;

export function route<C = unknown>(fn: Handler<C>) {
  return async (request: Request, context: C) => {
    try {
      const data = await fn(request, context);
      return Response.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      unstable_rethrow(error);
      if (error instanceof HttpError) {
        return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
      }
      console.error(error);
      return Response.json({ error: "Algo ha fallado en el servidor. Inténtalo de nuevo." }, { status: 500 });
    }
  };
}

export async function readJson(request: Request, maxBytes = 20_000): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "La petición es demasiado grande.");
  try {
    const data = JSON.parse(text || "{}");
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  throw new HttpError(400, "Petición no válida.");
}

export function str(value: unknown) {
  return typeof value === "string" ? value : "";
}
