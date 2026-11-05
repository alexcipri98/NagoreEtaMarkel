import assert from "node:assert/strict";
import { test } from "node:test";
import {
  entryPath,
  extForContentType,
  planBatches,
  safeName,
  zipName,
  type ExportPhoto,
} from "../src/lib/photo-download.ts";

function photo(id: string, bytes = 1000, over: Partial<ExportPhoto> = {}): ExportPhoto {
  return {
    id,
    authorName: "Laura García",
    category: "boda",
    createdAt: 1_700_000_000_000,
    bytes,
    status: "visible",
    url: "https://example.com/img",
    ...over,
  };
}

test("planBatches respeta el tope de cantidad", () => {
  const photos = Array.from({ length: 7 }, (_, i) => photo(`p${i}`));
  const batches = planBatches(photos, Number.MAX_SAFE_INTEGER, 3);
  assert.deepEqual(batches.map((b) => b.length), [3, 3, 1]);
  assert.deepEqual(batches.flat().map((p) => p.id), photos.map((p) => p.id));
});

test("planBatches respeta el tope de bytes y mete siempre al menos una", () => {
  const photos = [photo("a", 300), photo("b", 400), photo("c", 900), photo("d", 50)];
  const batches = planBatches(photos, 800, 100);
  assert.deepEqual(batches.map((b) => b.map((p) => p.id)), [["a", "b"], ["c"], ["d"]]);
  assert.deepEqual(planBatches([], 800, 100), []);
});

test("safeName limpia acentos y símbolos", () => {
  assert.equal(safeName("Laura García Martín"), "Laura-Garcia-Martin");
  assert.equal(safeName("Íñigo D'Arcy-López"), "Inigo-D-Arcy-Lopez");
  assert.equal(safeName("   "), "invitado");
  assert.equal(safeName("a".repeat(60)).length, 40);
});

test("extForContentType deduce la extensión", () => {
  assert.equal(extForContentType("image/jpeg"), "jpg");
  assert.equal(extForContentType("image/png"), "png");
  assert.equal(extForContentType("image/webp"), "webp");
  assert.equal(extForContentType(""), "jpg");
});

test("entryPath ordena por carpeta, índice y fecha", () => {
  assert.equal(entryPath(photo("p1"), 1, "jpg"), "boda/0001_2023-11-14_Laura-Garcia.jpg");
  assert.equal(entryPath(photo("p2", 0, { category: "recuerdos" }), 23, "png"), "recuerdos/0023_2023-11-14_Laura-Garcia.png");
  assert.equal(entryPath(photo("p3", 0, { createdAt: 0 }), 4, "jpg"), "boda/0004_sin-fecha_Laura-Garcia.jpg");
});

test("zipName numera cuando hay varios", () => {
  assert.equal(zipName(1, 1), "fotos-nagore-y-markel.zip");
  assert.equal(zipName(2, 5), "fotos-nagore-y-markel-2-de-5.zip");
});
