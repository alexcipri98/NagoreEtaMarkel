import type { Dedication, Photo, QuizQuestion } from "../types";

const palettes = [
  ["#DDE3D3", "#8A9A7B"],
  ["#F1E3D3", "#C27C5B"],
  ["#EBCFC0", "#A86446"],
  ["#E8DCC8", "#B8955A"],
  ["#E4E9DC", "#5E6F52"],
  ["#F5EFE4", "#C27C5B"],
];

function samplePhotoSvg(index: number, width: number, height: number) {
  const [bg, fg] = palettes[index % palettes.length];
  const cx = width / 2;
  const cy = height / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="100%" height="100%" fill="${bg}"/>
<g fill="none" stroke="${fg}" stroke-width="3" stroke-linecap="round" opacity="0.75">
<path d="M${cx} ${cy + 70} C ${cx} ${cy + 20}, ${cx - 10} ${cy - 20}, ${cx} ${cy - 60}"/>
<path d="M${cx} ${cy + 10} c -30 -10 -45 -35 -40 -55 c 25 0 40 25 40 55z"/>
<path d="M${cx} ${cy - 10} c 30 -10 45 -35 40 -55 c -25 0 -40 25 -40 55z"/>
<circle cx="${cx}" cy="${cy - 70}" r="12"/>
</g>
<text x="50%" y="${cy + 120}" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="${fg}">Foto de ejemplo</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const sizes: [number, number][] = [
  [800, 1000],
  [800, 600],
  [800, 800],
  [800, 1100],
  [800, 640],
  [800, 900],
];

export const samplePhotos: Photo[] = sizes.map(([w, h], i) => {
  const url = samplePhotoSvg(i, w, h);
  return {
    id: `sample-${i}`,
    authorId: "sample",
    authorName: "Invitado de ejemplo",
    category: i % 2 === 0 ? "boda" : "recuerdos",
    caption: "Esto es una imagen de ejemplo: aquí aparecerán las fotos reales de los invitados.",
    createdAt: Date.UTC(2024, 0, 1) - i * 60_000,
    width: w,
    height: h,
    bytes: 0,
    thumbUrl: url,
    fullUrl: url,
    demo: "sample",
  };
});

export const sampleDedications: Dedication[] = [
  {
    id: "sample-d1",
    authorId: "sample-1",
    authorName: "Invitado de ejemplo",
    text: "Texto de ejemplo. Aquí aparecerán las dedicatorias, deseos y palabras que los invitados escriban para Nagore y Markel.",
    createdAt: Date.UTC(2024, 0, 1, 12),
    status: "published",
    demo: true,
  },
  {
    id: "sample-d2",
    authorId: "sample-2",
    authorName: "Invitada de ejemplo",
    text: "Otra dedicatoria de ejemplo para que veas cómo quedan. Las de verdad las escribiréis vosotros.",
    createdAt: Date.UTC(2024, 0, 1, 11),
    status: "published",
    demo: true,
  },
];

export const sampleQuestions: QuizQuestion[] = [
  {
    id: "demo-1",
    text: "[Ejemplo] ¿Qué color predomina en esta web?",
    options: ["Verde salvia", "Rojo bombero", "Azul eléctrico", "Negro carbón"],
    correctIndex: 0,
    explanation: "Pregunta de demostración: el verde salvia y los tonos tierra son la paleta de la web.",
    category: "Demostración",
    order: 1,
    active: true,
    demo: true,
  },
  {
    id: "demo-2",
    text: "[Ejemplo] ¿Cuántas respuestas tiene cada pregunta del quiz?",
    options: ["Dos", "Tres", "Cuatro", "Diez"],
    correctIndex: 2,
    explanation: "Todas las preguntas tienen cuatro opciones.",
    category: "Demostración",
    order: 2,
    active: true,
    demo: true,
  },
  {
    id: "demo-3",
    text: "[Ejemplo] ¿Dónde se añadirán las preguntas reales sobre los novios?",
    options: ["En un papel", "En la administración o Firestore", "En el código de cada pantalla", "En ningún sitio"],
    correctIndex: 1,
    explanation: "Las preguntas reales se gestionan desde la administración, sin tocar la interfaz.",
    category: "Demostración",
    order: 3,
    active: true,
    demo: true,
  },
  {
    id: "demo-4",
    text: "[Ejemplo] ¿Dónde puedes dejar unas palabras a los novios?",
    options: ["En Dedicatorias", "En el quiz", "En tu perfil", "En ningún sitio"],
    correctIndex: 0,
    explanation: "La sección Dedicatorias es el libro de firmas de la boda.",
    category: "Demostración",
    order: 4,
    active: true,
    demo: true,
  },
];
