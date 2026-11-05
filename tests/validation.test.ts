import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_SETTINGS,
  LIMITS,
  displayName,
  isGuestRelation,
  relationJoke,
  sanitizeSettings,
  validateDedication,
  validateCaption,
  validateGuest,
  validateImageFile,
  validateQuestion,
} from "../src/lib/validation.ts";

test("valida nombre y apellidos", () => {
  assert.deepEqual(validateGuest("Laura", "García Martín"), { firstName: null, lastName: null });
  assert.deepEqual(validateGuest("  Íñigo ", "D'Arcy-López"), { firstName: null, lastName: null });
  assert.match(validateGuest("", "García").firstName ?? "", /Falta/);
  assert.match(validateGuest("L", "García").firstName ?? "", /corto/);
  assert.match(validateGuest("Laura", "<script>").lastName ?? "", /letras/);
  assert.match(validateGuest("a".repeat(41), "García").firstName ?? "", /40/);
  assert.equal(displayName("  Laura ", " García   Martín "), "Laura García Martín");
});

test("relación con los novios y su broma", () => {
  assert.ok(isGuestRelation("familia"));
  assert.ok(!isGuestRelation("cuñado"));
  assert.ok(!isGuestRelation(undefined));
  assert.equal(relationJoke("novia"), "Soy la novia");
  assert.equal(relationJoke("familia"), "Familiar directo de uno de los novios");
  assert.equal(relationJoke("amigo-novia"), "Amante del novio");
  assert.equal(relationJoke("amigo-novio"), "Amante de la novia");
  assert.equal(relationJoke("acompanante"), "No sé ni quiénes son los novios");
});

test("valida dedicatorias", () => {
  assert.match(validateDedication("   ") ?? "", /vacía/);
  assert.match(validateDedication("hola") ?? "", /mínimo/);
  assert.equal(validateDedication("¡Felicidades!"), null);
  assert.match(validateDedication("x".repeat(LIMITS.dedicationMaxLength + 1)) ?? "", /Máximo/);
});

test("valida comentarios de fotos", () => {
  assert.equal(validateCaption(""), null);
  assert.ok(validateCaption("x".repeat(LIMITS.captionMaxLength + 1)));
});

test("valida archivos de imagen y rechaza vídeos", () => {
  assert.equal(validateImageFile({ type: "image/jpeg", name: "a.jpg", size: 1000 }), null);
  assert.equal(validateImageFile({ type: "", name: "IMG_1.HEIC", size: 1000 }), null);
  assert.match(validateImageFile({ type: "video/mp4", name: "a.mp4", size: 1000 }) ?? "", /vídeos/);
  assert.match(validateImageFile({ type: "image/gif", name: "a.gif", size: 1000 }) ?? "", /Formato/);
  assert.match(validateImageFile({ type: "image/png", name: "a.png", size: LIMITS.maxOriginalBytes + 1 }) ?? "", /MB/);
  assert.match(validateImageFile({ type: "image/png", name: "a.png", size: 0 }) ?? "", /vacío/);
});

test("valida preguntas del quiz", () => {
  const ok = validateQuestion({ text: "¿Pregunta de prueba?", options: ["a", "b", "c", "d"], correctIndex: 2 });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value?.active, true);
  assert.equal(ok.value?.category, "General");
  assert.ok(validateQuestion({ text: "¿Pregunta?", options: ["a", "b", "c"], correctIndex: 0 }).error);
  assert.ok(validateQuestion({ text: "¿Pregunta?", options: ["a", "a", "c", "d"], correctIndex: 0 }).error);
  assert.ok(validateQuestion({ text: "¿Pregunta?", options: ["a", "b", "c", "d"], correctIndex: 4 }).error);
  assert.ok(validateQuestion(null).error);
});

test("sanea los ajustes y respeta los rangos", () => {
  const s = sanitizeSettings({
    maxDedicationsPerGuest: 99,
    maxPhotosPerGuest: 30,
    uploadsOpen: "sí",
    dedicationModeration: "pre",
    maxVotesPerGuest: 3,
    extra: 1,
  });
  assert.equal(s.maxDedicationsPerGuest, DEFAULT_SETTINGS.maxDedicationsPerGuest);
  assert.equal(s.maxPhotosPerGuest, 30);
  assert.equal(s.uploadsOpen, DEFAULT_SETTINGS.uploadsOpen);
  assert.equal(s.dedicationModeration, "pre");
  assert.ok(!("extra" in s) && !("maxVotesPerGuest" in s));
  assert.equal(DEFAULT_SETTINGS.maxDedicationsPerGuest, 5);
  assert.equal(DEFAULT_SETTINGS.maxPhotosPerGuest, 20);
});
