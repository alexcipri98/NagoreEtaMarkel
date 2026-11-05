import assert from "node:assert/strict";
import { test } from "node:test";
import { signParams } from "../src/lib/cloudinary-signature.ts";
import { compareQuizResults, formatDuration, gradeQuiz, quizVerdict, sanitizeAnswers } from "../src/lib/quiz.ts";
import { rankBy } from "../src/lib/ranking.ts";

test("clasificación del quiz: aciertos y, a igualdad, el más rápido", () => {
  const items = [
    { id: "lento", score: 8, durationMs: 95_000 },
    { id: "rapido", score: 8, durationMs: 61_000 },
    { id: "mejor", score: 9, durationMs: 120_000 },
    { id: "sinTiempo", score: 8, durationMs: null },
    { id: "pocos", score: 3, durationMs: 10_000 },
  ];
  const ranked = rankBy(items, compareQuizResults);
  assert.deepEqual(
    ranked.map((r) => [r.item.id, r.position, r.tied]),
    [
      ["mejor", 1, false],
      ["rapido", 2, false],
      ["lento", 3, false],
      ["sinTiempo", 4, false],
      ["pocos", 5, false],
    ],
  );
});

test("empate solo con mismos aciertos y mismo tiempo (1, 1, 3)", () => {
  const items = [
    { id: "a", score: 5, durationMs: 30_000 },
    { id: "b", score: 5, durationMs: 30_000 },
    { id: "c", score: 4, durationMs: 1_000 },
  ];
  assert.deepEqual(
    rankBy(items, compareQuizResults).map((r) => [r.item.id, r.position, r.tied]),
    [
      ["a", 1, true],
      ["b", 1, true],
      ["c", 3, false],
    ],
  );
  assert.deepEqual(rankBy([], compareQuizResults), []);
});

test("formatea el tiempo del quiz", () => {
  assert.equal(formatDuration(0), "0:00,0");
  assert.equal(formatDuration(83_456), "1:23,4");
  assert.equal(formatDuration(605_000), "10:05,0");
});

test("corrige el quiz y cuenta las no respondidas como fallo", () => {
  const questions = [
    { id: "q1", correctIndex: 0 },
    { id: "q2", correctIndex: 3, explanation: "Porque sí" },
    { id: "q3", correctIndex: 1 },
  ];
  const result = gradeQuiz(questions, { q1: 0, q2: 2 });
  assert.equal(result.score, 1);
  assert.equal(result.total, 3);
  assert.equal(result.percentage, 33);
  assert.equal(result.details[2].selectedIndex, null);
  assert.equal(result.details[1].explanation, "Porque sí");
  assert.equal(gradeQuiz([], {}).percentage, 0);
});

test("sanea respuestas manipuladas", () => {
  const answers = sanitizeAnswers({ q1: 1, q2: 9, q3: "2", q4: 1.5, otra: 0, __proto__: 1 }, ["q1", "q2", "q3", "q4"]);
  assert.deepEqual(answers, { q1: 1 });
  assert.deepEqual(sanitizeAnswers(null, ["q1"]), {});
});

test("mensaje final según el porcentaje", () => {
  assert.match(quizVerdict(100).title, /honor/);
  assert.ok(quizVerdict(0).title.length > 0);
});

test("firma de Cloudinary coincide con el ejemplo de la documentación", () => {
  const signature = signParams(
    { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 },
    "abcd",
  );
  assert.equal(signature, "bfd09f95f331f558cbd1320e67aa8d488770583e");
});
