import { isAdminToken, requireUser } from "@/server/auth";
import { route } from "@/server/http";

export const GET = route(async (request) => {
  const token = await requireUser(request);
  return { isAdmin: isAdminToken(token), email: token.email ?? null };
});
