import type { Metadata } from "next";
import { DedicationsView } from "@/components/dedications/DedicationsView";

export const metadata: Metadata = { title: "Dedicatorias · Nagore & Markel" };

export default function Page() {
  return <DedicationsView />;
}
