import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/ProfileView";

export const metadata: Metadata = { title: "Tu perfil · Nagore & Markel" };

export default function Page() {
  return <ProfileView />;
}
