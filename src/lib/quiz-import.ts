import { validateQuestion, type QuestionInput } from "./validation.ts";

export interface ParsedImport {
  questions: QuestionInput[];
  errors: string[];
}

export const IMPORT_EXAMPLE = `[Cómo se conocieron] ¿Dónde se conocieron Nagore y Markel?
En la universidad
*En un concierto
En el trabajo
En un viaje
> Explicación opcional que se ve al terminar

¿Quién de los dos cocina mejor?
*Nagore
Markel
Los dos igual
Ninguno`;

export function parseQuestionsText(text: string, firstOrder = 1): ParsedImport {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length);
  const questions: QuestionInput[] = [];
  const errors: string[] = [];

  blocks.forEach((lines, i) => {
    const label = `Pregunta ${i + 1}`;
    const [head, ...rest] = lines;
    let first = head;
    let category = "General";
    const categoryMatch = first.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (categoryMatch) {
      category = categoryMatch[1].trim();
      first = categoryMatch[2].trim();
    }
    const explanation = rest.filter((l) => l.startsWith(">")).map((l) => l.slice(1).trim()).join(" ");
    const answerLines = rest.filter((l) => !l.startsWith(">"));
    const marked = answerLines.filter((l) => l.startsWith("*")).length;
    if (answerLines.length !== 4) return errors.push(`${label}: necesita exactamente 4 respuestas (tiene ${answerLines.length}).`);
    if (marked !== 1) return errors.push(`${label}: marca una única respuesta correcta con * al principio.`);
    const { value, error } = validateQuestion({
      text: first,
      options: answerLines.map((l) => l.replace(/^\*\s*/, "")),
      correctIndex: answerLines.findIndex((l) => l.startsWith("*")),
      explanation,
      category,
      order: firstOrder + questions.length,
      active: true,
    });
    if (value) questions.push(value);
    else errors.push(`${label}: ${error}`);
  });

  if (!blocks.length) errors.push("Pega al menos una pregunta.");
  return { questions, errors };
}
