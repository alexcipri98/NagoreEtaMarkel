import assert from "node:assert/strict";
import { test } from "node:test";
import { IMPORT_EXAMPLE, parseQuestionsText } from "../src/lib/quiz-import.ts";

test("importa el ejemplo con categoría, correcta y explicación", () => {
  const { questions, errors } = parseQuestionsText(IMPORT_EXAMPLE, 5);
  assert.deepEqual(errors, []);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].category, "Cómo se conocieron");
  assert.equal(questions[0].text, "¿Dónde se conocieron Nagore y Markel?");
  assert.equal(questions[0].correctIndex, 1);
  assert.equal(questions[0].options[1], "En un concierto");
  assert.equal(questions[0].explanation, "Explicación opcional que se ve al terminar");
  assert.deepEqual([questions[0].order, questions[1].order], [5, 6]);
  assert.equal(questions[1].category, "General");
  assert.equal(questions[1].correctIndex, 0);
});

test("acepta saltos de línea de Windows y espacios extra", () => {
  const { questions, errors } = parseQuestionsText("  ¿Pregunta uno?  \r\n a\r\n*b\r\n c \r\nd\r\n\r\n\r\n");
  assert.deepEqual(errors, []);
  assert.equal(questions[0].options[2], "c");
});

test("informa de errores por pregunta sin descartar las válidas", () => {
  const text = "¿Tres respuestas?\n*a\nb\nc\n\n¿Dos correctas?\n*a\n*b\nc\nd\n\n¿Ninguna correcta?\na\nb\nc\nd\n\n¿Repetidas?\n*a\na\nc\nd\n\n¿Esta sí vale?\na\nb\n*c\nd";
  const { questions, errors } = parseQuestionsText(text);
  assert.equal(questions.length, 1);
  assert.equal(questions[0].correctIndex, 2);
  assert.equal(errors.length, 4);
  assert.match(errors[0], /Pregunta 1: .*4 respuestas/);
  assert.match(errors[1], /Pregunta 2: .*única/);
  assert.match(errors[2], /Pregunta 3: .*única/);
  assert.match(errors[3], /Pregunta 4: .*distintas/);
});

test("texto vacío", () => {
  assert.deepEqual(parseQuestionsText("   \n  ").errors, ["Pega al menos una pregunta."]);
});
