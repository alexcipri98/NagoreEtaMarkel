import { connection } from "next/server";
import { isCloudinaryConfigured } from "@/server/cloudinary";
import { isAdminSdkConfigured } from "@/server/firebase-admin";
import { route } from "@/server/http";

export const GET = route(async () => {
  await connection();
  return { server: isAdminSdkConfigured(), uploads: isAdminSdkConfigured() && isCloudinaryConfigured() };
});
