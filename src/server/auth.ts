import "server-only";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth } from "./firebase-admin";
import { HttpError } from "./http";

export async function requireUser(request: Request): Promise<DecodedIdToken> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Necesitamos identificarte de nuevo. Recarga la página.");
  const auth = adminAuth();
  try {
    return await auth.verifyIdToken(token);
  } catch {
    throw new HttpError(401, "Tu sesión ha caducado. Recarga la página.");
  }
}

function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminToken(token: DecodedIdToken) {
  const email = token.email?.toLowerCase();
  return Boolean(
    email && token.email_verified && token.firebase.sign_in_provider === "google.com" && adminEmails().includes(email),
  );
}

export async function requireAdmin(request: Request) {
  const token = await requireUser(request);
  if (!isAdminToken(token)) throw new HttpError(403, "No tienes permisos de administración.");
  return token;
}
