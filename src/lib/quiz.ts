import type { QuizAnswerDetail, QuizQuestion } from "./types";

export type QuizAnswers = Record<string, number>;

export function sanitizeAnswers(input: unknown, questionIds: string[], optionCount = 4): QuizAnswers {
  const answers: QuizAnswers = {};
  if (!input || typeof input !== "object") return answers;
  for (const id of questionIds) {
    const v = (input as Record<string, unknown>)[id];
    if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < optionCount) answers[id] = v as number;
  }
  return answers;
}

export function gradeQuiz(questions: Pick<QuizQuestion, "id" | "correctIndex" | "explanation">[], answers: QuizAnswers) {
  const details: QuizAnswerDetail[] = questions.map((q) => {
    const selectedIndex = answers[q.id] ?? null;
    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      correct: selectedIndex === q.correctIndex,
      explanation: q.explanation || undefined,
    };
  });
  const score = details.filter((d) => d.correct).length;
  const total = questions.length;
  return { score, total, percentage: total ? Math.round((score / total) * 100) : 0, details };
}

export interface TimedScore {
  score: number;
  durationMs: number | null;
}

export function compareQuizResults(a: TimedScore, b: TimedScore) {
  return b.score - a.score || (a.durationMs ?? Infinity) - (b.durationMs ?? Infinity) || 0;
}

export function formatDuration(ms: number) {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, "0")},${tenths % 10}`;
}

export function quizVerdict(percentage: number) {
  if (percentage === 100) return { title: "¡Matrícula de honor!", text: "Conoces a Nagore y Markel mejor que su propio espejo. Sospechoso." };
  if (percentage >= 80) return { title: "Íntimo de la pareja", text: "Tienes asiento reservado en todas sus cenas. Bien jugado." };
  if (percentage >= 50) return { title: "Buen amigo, sin duda", text: "Sabes lo importante. Lo demás se aprende en la barra libre." };
  if (percentage >= 25) return { title: "Vas por buen camino", text: "Hoy es el día perfecto para preguntarles más cosas." };
  return { title: "¿Seguro que has venido a esta boda?", text: "Tranquilo: el baile todavía puede salvar la noche." };
}
