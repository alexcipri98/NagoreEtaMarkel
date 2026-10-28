import type { Metadata } from "next";
import { RankingView } from "@/components/ranking/RankingView";

export const metadata: Metadata = { title: "Ranking · Nagore & Markel" };

export default function Page() {
  return <RankingView />;
}
