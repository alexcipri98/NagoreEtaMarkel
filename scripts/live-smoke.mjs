import { readFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const BASE = process.env.BASE_URL ?? "http://localhost:3000/nagoreEtaMarkel";
const IMAGE = process.argv[2];
const KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!KEY || !PROJECT || !process.env.FIREBASE_PRIVATE_KEY) {
  console.error("Faltan variables en .env.local");
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const db = getFirestore();
const results = [];
const created = { users: [], anecdotes: [], photos: [] };

function check(name, ok, detail = "") {
  results.push(`${ok ? "✔" : "✖"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function signUp() {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json());
  created.users.push(r.localId);
  return { uid: r.localId, token: r.idToken };
}

async function call(user, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function readDoc(user, path) {
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    headers: { Authorization: `Bearer ${user.token}` },
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

try {
  const status = await fetch(`${BASE}/api/status`).then((r) => r.json());
  check("Servidor y subidas configurados", status.server && status.uploads, JSON.stringify(status));

  const A = await signUp();
  const B = await signUp();
  check("Acceso anónimo de dos invitados", Boolean(A.token && B.token));

  let r = await call(A, "POST", "/api/guest", { firstName: "Prueba", lastName: "Automática Uno" });
  check("Registrar invitado A", r.status === 200, r.data.displayName);
  r = await call(B, "POST", "/api/guest", { firstName: "Prueba", lastName: "Automática Dos" });
  check("Registrar invitado B", r.status === 200);
  r = await call(B, "POST", "/api/guest", { firstName: "<b>", lastName: "x" });
  check("Rechaza nombre no válido", r.status === 400, r.data.error);

  r = await call(A, "POST", "/api/anecdotes", { text: "  " });
  check("Rechaza anécdota vacía", r.status === 400, r.data.error);
  r = await call(A, "POST", "/api/anecdotes", { text: "Anécdota de prueba automática, se borrará enseguida." });
  const anecdoteId = r.data.id;
  if (anecdoteId) created.anecdotes.push(anecdoteId);
  check("Publicar anécdota", r.status === 200 && r.data.status === "published" && r.data.authorName === "Prueba Automática Uno");
  r = await call(A, "POST", "/api/anecdotes", { text: "Segunda anécdota demasiado rápida para pasar." });
  check("Límite de frecuencia entre anécdotas", r.status === 429, r.data.error);

  r = await call(A, "POST", `/api/anecdotes/${anecdoteId}/vote`);
  check("No se puede votar la propia anécdota", r.status === 403, r.data.error);
  r = await call(B, "POST", `/api/anecdotes/${anecdoteId}/vote`);
  check("B vota la anécdota de A", r.status === 200 && r.data.votesUsed === 1);
  r = await call(B, "POST", `/api/anecdotes/${anecdoteId}/vote`);
  check("Votar dos veces no suma dos votos", r.status === 200 && r.data.votesUsed === 1);
  let doc = await readDoc(B, `anecdotes/${anecdoteId}`);
  check("Contador de votos = 1 (leído desde Firestore)", doc.data.fields?.voteCount?.integerValue === "1");
  r = await call(B, "DELETE", `/api/anecdotes/${anecdoteId}/vote`);
  doc = await readDoc(B, `anecdotes/${anecdoteId}`);
  check("Retirar voto", r.status === 200 && doc.data.fields?.voteCount?.integerValue === "0");
  await call(B, "POST", `/api/anecdotes/${anecdoteId}/vote`);
  doc = await readDoc(A, `anecdoteVotes/${anecdoteId}_${B.uid}`);
  check("El voto de B es secreto para A", doc.status === 403);
  doc = await readDoc(B, `guests/${A.uid}`);
  check("B no puede leer el perfil de A", doc.status === 403);
  r = await call(B, "DELETE", `/api/anecdotes/${anecdoteId}`);
  check("B no puede borrar la anécdota de A", r.status === 403, r.data.error);

  r = await call(A, "GET", "/api/quiz");
  check("Quiz responde sin desvelar respuestas", r.status === 200 && r.data.questions.every((q) => !("correctIndex" in q)), `${r.data.questions?.length ?? 0} preguntas`);

  r = await call(A, "POST", "/api/admin/quiz", { text: "¿Hack?", options: ["a", "b", "c", "d"], correctIndex: 0 });
  check("Invitado no puede crear preguntas", r.status === 403);
  r = await call(A, "POST", "/api/admin/quiz/import", { questions: [{ text: "¿Hack?", options: ["a", "b", "c", "d"], correctIndex: 0 }] });
  check("Invitado no puede importar preguntas", r.status === 403);
  r = await call(A, "DELETE", "/api/admin/quiz/results");
  check("Invitado no puede reiniciar resultados", r.status === 403);

  const hadQuestions = !(await db.collection("quizQuestions").limit(1).get()).empty;
  if (!hadQuestions) {
    const q1 = db.collection("quizQuestions").doc();
    const q2 = db.collection("quizQuestions").doc();
    created.questions = [q1.id, q2.id];
    await q1.set({ text: "[PRUEBA] Primera", options: ["a", "b", "c", "d"], correctIndex: 2, explanation: "Porque sí", category: "Prueba", order: 1, active: true });
    await q2.set({ text: "[PRUEBA] Segunda", options: ["e", "f", "g", "h"], correctIndex: 0, explanation: "", category: "Prueba", order: 2, active: true });
    await new Promise((res) => setTimeout(res, 31_000));
    r = await call(A, "GET", "/api/quiz");
    check(
      "Las preguntas añadidas llegan al quiz sin la respuesta",
      r.status === 200 && r.data.questions.length === 2 && r.data.questions.every((q) => !("correctIndex" in q)) && r.data.questions[0].text === "[PRUEBA] Primera",
    );
    r = await call(A, "POST", "/api/quiz/submit", { answers: { [q1.id]: 2, [q2.id]: 3 } });
    check("El servidor corrige el quiz", r.status === 200 && r.data.score === 1 && r.data.total === 2 && r.data.percentage === 50, `${r.data.score}/${r.data.total}`);
    r = await call(A, "POST", "/api/quiz/submit", { answers: { [q1.id]: 2, [q2.id]: 0 } });
    check("Un único intento por invitado", r.data.alreadySubmitted === true && r.data.score === 1);
  }

  r = await call(A, "GET", "/api/admin/me");
  check("Invitado anónimo no es administrador", r.status === 200 && r.data.isAdmin === false);
  r = await call(A, "GET", "/api/admin/overview");
  check("Administración bloqueada para invitados", r.status === 403, r.data.error);

  if (IMAGE) {
    const sign = await call(A, "POST", "/api/photos/sign");
    check("Firma de subida", sign.status === 200 && sign.data.params?.public_id?.includes(A.uid));
    const form = new FormData();
    form.append("file", new Blob([readFileSync(IMAGE)], { type: "image/jpeg" }), "prueba.jpg");
    for (const [k, v] of Object.entries(sign.data.params)) form.append(k, String(v));
    form.append("api_key", sign.data.apiKey);
    form.append("signature", sign.data.signature);
    const up = await fetch(`https://api.cloudinary.com/v1_1/${sign.data.cloudName}/image/upload`, { method: "POST", body: form });
    const upData = await up.json();
    check("Subida a Cloudinary", up.ok, up.ok ? `${Math.round(upData.bytes / 1024)} KB` : upData.error?.message);

    const tampered = new FormData();
    tampered.append("file", new Blob([readFileSync(IMAGE)], { type: "image/jpeg" }), "otra.jpg");
    for (const [k, v] of Object.entries({ ...sign.data.params, public_id: "nem/hack/otro" })) tampered.append(k, String(v));
    tampered.append("api_key", sign.data.apiKey);
    tampered.append("signature", sign.data.signature);
    const bad = await fetch(`https://api.cloudinary.com/v1_1/${sign.data.cloudName}/image/upload`, { method: "POST", body: tampered });
    check("Cloudinary rechaza una firma manipulada", bad.status === 401, `HTTP ${bad.status}`);

    r = await call(B, "POST", "/api/photos", { publicId: sign.data.params.public_id, category: "boda" });
    check("B no puede registrar la foto de A", r.status === 400, r.data.error);
    r = await call(A, "POST", "/api/photos", { publicId: sign.data.params.public_id, category: "boda", caption: "Prueba", width: 1200, height: 1200 });
    const photoId = r.data.id;
    if (photoId) created.photos.push(photoId);
    check("Registrar foto", r.status === 200 && r.data.authorName === "Prueba Automática Uno");
    r = await call(A, "POST", "/api/photos", { publicId: sign.data.params.public_id, category: "boda" });
    check("No se puede registrar la misma foto dos veces", r.status === 409, r.data.error);

    doc = await readDoc(B, `photos/${photoId}`);
    check("La foto es visible para otros invitados", doc.status === 200);
    const thumb = await fetch(doc.data.fields?.thumbUrl?.stringValue ?? "");
    check("Miniatura optimizada servida", thumb.ok, `${Math.round(Number(thumb.headers.get("content-length") ?? 0) / 1024)} KB, ${thumb.headers.get("content-type")}`);

    r = await call(B, "DELETE", `/api/photos/${photoId}`);
    check("B no puede borrar la foto de A", r.status === 403, r.data.error);
    r = await call(A, "DELETE", `/api/photos/${photoId}`);
    check("A borra su foto (Firestore + Cloudinary)", r.status === 200);
    if (r.status === 200) created.photos.pop();
    const gone = await (await db.collection("guests").doc(A.uid).get()).get("photoCount");
    check("Contador de fotos devuelto", gone === 0);
  }

  r = await call(A, "DELETE", `/api/anecdotes/${anecdoteId}`);
  if (r.status === 200) created.anecdotes.pop();
  const bGuest = await db.collection("guests").doc(B.uid).get();
  check("Borrar anécdota devuelve el voto a B", r.status === 200 && bGuest.get("votesUsed") === 0);
} catch (error) {
  check("Error inesperado", false, error.message);
} finally {
  for (const id of created.anecdotes) await db.collection("anecdotes").doc(id).delete();
  for (const id of created.photos) await db.collection("photos").doc(id).delete();
  for (const id of created.questions ?? []) await db.collection("quizQuestions").doc(id).delete();
  for (const uid of created.users) await db.collection("quizResults").doc(uid).delete();
  for (const uid of created.users) {
    await db.collection("guests").doc(uid).delete();
    const votes = await db.collection("anecdoteVotes").where("voterId", "==", uid).get();
    for (const v of votes.docs) await v.ref.delete();
  }
  const stats = db.collection("config").doc("stats");
  if (((await stats.get()).get("photoCount") ?? 0) <= 0) await stats.delete();
  if (created.users.length) await getAuth().deleteUsers(created.users);
  console.log(results.join("\n"));
  console.log("\nLimpieza: invitados, votos, anécdotas, fotos y usuarios de prueba eliminados.");
}
process.exit(results.some((r) => r.startsWith("✖")) ? 1 : 0);
