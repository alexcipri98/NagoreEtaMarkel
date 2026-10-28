import { requireAdmin } from "@/server/auth";
import { clearSettingsCache, getSettings, settingsRef } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { readJson, route } from "@/server/http";
import { sanitizeSettings } from "@/lib/validation";

export const PUT = route(async (request) => {
  await requireAdmin(request);
  const db = adminDb();
  const settings = sanitizeSettings(await readJson(request), await getSettings(db, true));
  await settingsRef(db).set(settings);
  clearSettingsCache();
  return settings;
});
