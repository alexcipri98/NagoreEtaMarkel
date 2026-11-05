import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000/nagoreEtaMarkel";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = process.env.SCREENSHOTS ?? join(tmpdir(), "nem-screens");
const PORT = 9333;
const LIVE = process.env.E2E_LIVE === "1";
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "nem-chrome-"))}`,
  "--no-first-run",
  "--no-default-browser-check",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  try {
    target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
  } catch {
    await sleep(200);
  }
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let nextId = 0;
const pending = new Map();
const problems = [];
ws.addEventListener("message", ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === "Runtime.exceptionThrown") problems.push(`excepción: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
    problems.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });

async function evaluate(expression) {
  const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
  return res.result.value;
}

async function waitFor(expression, label, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression).catch(() => false)) return;
    await sleep(100);
  }
  throw new Error(`Tiempo agotado esperando: ${label}`);
}

const hasText = (text) => `document.body.textContent.includes(${JSON.stringify(text)})`;
const waitText = (text, timeout) => waitFor(hasText(text), `"${text}"`, timeout);

async function clickText(text, selector = "button, a, label") {
  const ok = await evaluate(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.innerText.trim().includes(${JSON.stringify(text)}) && !e.disabled);
    if (!el) return false;
    el.click();
    return true;
  })()`);
  if (!ok) throw new Error(`No encuentro elemento clicable: "${text}"`);
  await sleep(150);
}

async function type(selector, value) {
  await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
  })()`);
}

async function viewport(width, height, mobile) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
}

async function go(path) {
  await send("Page.navigate", { url: BASE + path });
  await waitFor("document.readyState === 'complete'", "carga de página");
  await sleep(400);
}

async function shot(name) {
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
}

const steps = [];
async function step(name, fn) {
  try {
    await fn();
    steps.push(`✔ ${name}`);
  } catch (error) {
    steps.push(`✖ ${name}: ${error.message}`);
    await shot(`error-${steps.length}`).catch(() => undefined);
  }
}

await send("Page.enable");
await send("Runtime.enable");
await viewport(390, 844, true);

await step("Pantalla de bienvenida y validación", async () => {
  await go("/");
  await waitText("Entrar a la celebración");
  await shot("01-bienvenida");
  await clickText("Entrar a la celebración");
  await waitText("Falta tu nombre");
});

await step("Identificación del invitado", async () => {
  await type('input[autocomplete="given-name"]', "Laura");
  await type('input[autocomplete="family-name"]', "García Martín");
  await clickText("Entrar a la celebración");
  await waitText("Hola, Laura");
  await sleep(900);
  await shot("02-inicio");
});

await step("La identidad persiste al recargar", async () => {
  await go("/");
  await waitText("Laura García Martín");
});

await step("Navegación inferior", async () => {
  for (const [label, text] of [
    ["Álbum", "Lo que vimos"],
    ["Anécdotas", "Lo que no sale"],
    ["Ranking", "El podio"],
    ["Quiz", LIVE ? "Las preguntas están en camino" : "Cuánto sabes"],
    ["Inicio", "Hola, Laura"],
  ]) {
    await clickText(label, "nav a");
    await waitText(text);
  }
});

if (LIVE) {
await step("Secciones en modo real sin errores", async () => {
  for (const [path, text] of [
    ["/album", "Lo que vimos"],
    ["/anecdotas", "Silencio sospechoso"],
    ["/ranking", "Aún no hay votos"],
    ["/quiz", "Las preguntas están en camino"],
    ["/perfil", "conectado; subidas de fotos activas"],
    ["/admin", "Entrar con Google"],
  ]) {
    await go(path);
    await waitText(text);
    const alert = await evaluate(`document.querySelector('[role=alert]')?.textContent ?? ""`);
    if (alert) throw new Error(`${path}: ${alert}`);
    await shot(`live${path.replace("/", "-")}`);
  }
});

} else {
await step("Publicar anécdota (validación + éxito)", async () => {
  await go("/anecdotas");
  await waitText("Cuéntanos una");
  await type("#anecdote", "corta");
  await clickText("Publicar anécdota");
  await waitText("mínimo 10");
  await type("#anecdote", "Esta es una anécdota de prueba automática para comprobar el flujo.");
  await clickText("Publicar anécdota");
  await waitText("Anécdota publicada");
  await waitText("Laura García Martín (tú)");
});

await step("No se puede votar la propia anécdota", async () => {
  const disabled = await evaluate(
    `[...document.querySelectorAll("article")].find((a) => a.innerText.includes("(tú)")).querySelector("button[aria-pressed]").disabled`,
  );
  if (!disabled) throw new Error("El botón de voto propio está habilitado");
});

await step("Votar y límite de 3 votos", async () => {
  for (let i = 0; i < 3; i++) {
    await evaluate(`[...document.querySelectorAll("button[aria-pressed='false']")].find((b) => !b.disabled).click()`);
    await waitText(`Te quedan ${2 - i} de 3`);
  }
  await shot("03-anecdotas");
  await evaluate(`document.querySelector("button[aria-pressed='true']").click()`);
  await waitText("Voto retirado");
  await waitText("Te quedan 1 de 3");
});

await step("Ranking con podio", async () => {
  await go("/ranking");
  await waitText("Oro");
  await sleep(700);
  await shot("04-ranking");
});

await step("Quiz completo", async () => {
  await go("/quiz");
  await waitText("Empezar el quiz");
  await shot("05-quiz-intro");
  await clickText("Empezar el quiz");
  for (let i = 0; i < 4; i++) {
    await waitText(`Pregunta ${i + 1} de 4`);
    await evaluate(`document.querySelectorAll("[role=radio]")[0].click()`);
    await sleep(100);
    if (i === 1) await shot("06-quiz-pregunta");
    if (i < 3) await clickText("Siguiente");
  }
  await clickText("Terminar");
  await waitText("¿Entregamos el examen?");
  await clickText("Entregar", "dialog button");
  await waitText("Tu resultado");
  await sleep(1200);
  await shot("07-quiz-resultado");
  await go("/quiz");
  await waitText("Tu resultado");
});

await step("Álbum: subir foto (demo), progreso y galería", async () => {
  await go("/album");
  await waitText("Lo que vimos");
  await clickText("Subir", "button");
  await waitText("Compartir fotos");
  await evaluate(`(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 3000; canvas.height = 2000;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 400; i++) { ctx.fillStyle = "hsl(" + (i * 37 % 360) + ",60%,60%)"; ctx.fillRect(Math.random()*3000, Math.random()*2000, 200, 200); }
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "grande.png", { type: "image/png" }));
    dt.items.add(new File(["x"], "video.mp4", { type: "video/mp4" }));
    const input = document.querySelector("#photo-input");
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await waitText("Los vídeos no están permitidos");
  await clickText("Subir 1 foto", "dialog button");
  await waitText("Foto añadida", 15000);
  await shot("08-subida");
  await clickText("Cerrar", "dialog button");
  await waitText("Solo en tu móvil");
  await sleep(600);
  await shot("09-album");
});

await step("Lightbox", async () => {
  await evaluate(`document.querySelector(".columns-2 button").click()`);
  await waitFor(`!!document.querySelector('[aria-label="Foto ampliada"]')`, "lightbox");
  await sleep(500);
  await shot("10-lightbox");
  await clickText("", '[aria-label="Cerrar"]');
});

await step("Perfil: cambiar datos", async () => {
  await go("/perfil");
  await type('input[autocomplete="given-name"]', "Laurita");
  await clickText("Guardar cambios");
  await waitText("Datos actualizados");
  await waitText("Laurita García Martín");
  await shot("11-perfil");
});

await step("Admin en modo demo no expone funciones", async () => {
  await go("/admin");
  await waitText("Disponible cuando se conecte Firebase");
});

await step("Página 404", async () => {
  await go("/no-existe");
  await waitText("Esta mesa no existe");
});

}

await step("Escritorio", async () => {
  await viewport(1280, 860, false);
  await go("/");
  await sleep(900);
  await shot("12-escritorio-inicio");
  await go("/album");
  await sleep(700);
  await shot("13-escritorio-album");
  await go("/ranking");
  await sleep(700);
  await shot("14-escritorio-ranking");
});

console.log(steps.join("\n"));
console.log(problems.length ? `\nProblemas en consola:\n${[...new Set(problems)].join("\n")}` : "\nSin errores en consola.");
console.log(`\nCapturas en ${OUT}`);
ws.close();
chrome.kill();
process.exit(steps.some((s) => s.startsWith("✖")) ? 1 : 0);
