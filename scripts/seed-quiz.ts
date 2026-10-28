import { readFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { validateQuestion } from "../src/lib/validation.ts";

const file = process.argv[2];
const replace = process.argv.includes("--replace");

if (!file) {
  console.error("Uso: npm run seed:quiz -- data/mis-preguntas.json [--replace]");
  process.exit(1);
}

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
  console.error("Faltan FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL o FIREBASE_PRIVATE_KEY en .env.local");
  process.exit(1);
}

const raw = JSON.parse(readFileSync(file, "utf8"));
if (!Array.isArray(raw)) throw new Error("El archivo debe contener una lista de preguntas.");
const questions = raw.map((q, i) => {
  const { value, error } = validateQuestion(q);
  if (!value) throw new Error(`Pregunta ${i + 1}: ${error}`);
  return value;
});

initializeApp({
  credential: cert({
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_CLIENT_EMAIL,
    privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const db = getFirestore();
const collection = db.collection("quizQuestions");

if (replace) {
  const existing = await collection.get();
  const batch = db.batch();
  existing.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  console.log(`Borradas ${existing.size} preguntas anteriores.`);
}

const batch = db.batch();
questions.forEach((q) => batch.set(collection.doc(), q));
await batch.commit();
console.log(`Importadas ${questions.length} preguntas (${questions.filter((q) => q.active).length} activas).`);
