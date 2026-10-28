import type { Metadata } from "next";
import { AnecdotesView } from "@/components/anecdotes/AnecdotesView";

export const metadata: Metadata = { title: "Anécdotas · Nagore & Markel" };

export default function Page() {
  return <AnecdotesView />;
}
