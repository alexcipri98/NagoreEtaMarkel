import type { Metadata } from "next";
import { QuizView } from "@/components/quiz/QuizView";

export const metadata: Metadata = { title: "Quiz · Nagore & Markel" };

export default function Page() {
  return <QuizView />;
}
