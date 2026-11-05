import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { isAdminSdkConfigured } from "./firebase-admin";
import { HttpError } from "./http";

export interface VerifiedToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  firebase: { sign_in_provider?: string };
}

const GOOGLE_KEYS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export async function requireUser(request: Request): Promise<VerifiedToken> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Necesitamos identificarte de nuevo. Recarga la página.");
  if (!isAdminSdkConfigured()) throw new HttpError(503, "El servidor todavía no está conectado a Firebase.");
  const projectId = process.env.FIREBASE_PROJECT_ID!;
  try {
    const { payload } = await jwtVerify(token, GOOGLE_KEYS, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    const authTime = Number(payload.auth_time);
    if (!payload.sub || !Number.isFinite(authTime) || authTime > Date.now() / 1000 + 300) throw new Error("token");
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : undefined,
      email_verified: payload.email_verified === true,
      firebase: (payload.firebase as VerifiedToken["firebase"]) ?? {},
    };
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

export function isAdminToken(token: VerifiedToken) {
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
