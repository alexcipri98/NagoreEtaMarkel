import type { Metadata } from "next";
import { AdminView } from "@/components/admin/AdminView";

export const metadata: Metadata = { title: "Administración · Nagore & Markel" };

export default function Page() {
  return <AdminView />;
}
