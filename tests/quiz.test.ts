import assert from "node:assert/strict";
import { test } from "node:test";
import { signParams } from "../src/lib/cloudinary-signature.ts";
import { gradeQuiz, quizVerdict, sanitizeAnswers } from "../src/lib/quiz.ts";
import { rankBy } from "../src/lib/ranking.ts";

test("clasificación del quiz con empates estilo competición (1, 1, 3)", () => {
  const items = [
    { id: "a", votes: 2, at: 3 },
    { id: "b", votes: 5, at: 2 },
    { id: "c", votes: 5, at: 1 },
    { id: "d", votes: 1, at: 4 },
  ];
  const ranked = rankBy(items, (i) => i.votes, (x, y) => x.at - y.at);
  assert.deepEqual(
    ranked.map((r) => [r.item.id, r.position, r.tied]),
    [
      ["c", 1, true],
      ["b", 1, true],
      ["a", 3, false],
      ["d", 4, false],
    ],
  );
  assert.deepEqual(rankBy([], (x: number) => x), []);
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
