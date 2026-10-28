import type { AppSettings, PhotoCategory } from "./types";

function envNumber(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const LIMITS = {
  maxOriginalBytes: envNumber(process.env.NEXT_PUBLIC_MAX_ORIGINAL_MB, 5) * 1024 * 1024,
  targetPhotoBytes: 550 * 1024,
  maxPhotoDimension: 2048,
  maxFilesPerBatch: 10,
  nameMaxLength: 40,
  captionMaxLength: 200,
  anecdoteMinLength: 10,
  anecdoteMaxLength: envNumber(process.env.NEXT_PUBLIC_ANECDOTE_MAX_LENGTH, 600),
  quizOptions: 4,
};

export const DEFAULT_SETTINGS: AppSettings = {
  uploadsOpen: true,
  anecdotesOpen: true,
  votingOpen: true,
  quizOpen: true,
  maxPhotosPerGuest: envNumber(process.env.NEXT_PUBLIC_MAX_PHOTOS_PER_GUEST, 20),
  maxAnecdotesPerGuest: 10,
  maxVotesPerGuest: 3,
  anecdoteModeration: "post",
  quizSaveResults: true,
  quizRevealAnswers: true,
  quizShowLeaderboard: false,
};

export function normalizeSpaces(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

const NAME_PATTERN = /^[\p{L}\p{M}' .-]+$/u;

export function validateNamePart(value: string, label: string): string | null {
  const v = normalizeSpaces(value);
  if (!v) return `Falta tu ${label}.`;
  if (v.length < 2) return `Tu ${label} parece demasiado corto.`;
  if (v.length > LIMITS.nameMaxLength) return `Tu ${label} no puede superar ${LIMITS.nameMaxLength} caracteres.`;
  if (!NAME_PATTERN.test(v)) return `Usa solo letras en tu ${label}.`;
  return null;
}

export function validateGuest(firstName: string, lastName: string) {
  return {
    firstName: validateNamePart(firstName, "nombre"),
    lastName: validateNamePart(lastName, "apellido"),
  };
}

export function displayName(firstName: string, lastName: string) {
  return `${normalizeSpaces(firstName)} ${normalizeSpaces(lastName)}`.trim();
}

export function validateAnecdote(text: string, maxLength = LIMITS.anecdoteMaxLength): string | null {
  const v = text.trim();
  if (!v) return "La anécdota está vacía. ¡Seguro que tienes alguna!";
  if (v.length < LIMITS.anecdoteMinLength) return `Cuéntanos un poco más (mínimo ${LIMITS.anecdoteMinLength} caracteres).`;
  if (v.length > maxLength) return `Máximo ${maxLength} caracteres. Resume un poquito.`;
  return null;
}

export function validateCaption(caption: string): string | null {
  return caption.trim().length > LIMITS.captionMaxLength
    ? `El comentario no puede superar ${LIMITS.captionMaxLength} caracteres.`
    : null;
}

export function isPhotoCategory(value: unknown): value is PhotoCategory {
  return value === "boda" || value === "recuerdos";
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

export function validateImageFile(
  file: { type: string; name: string; size: number },
  maxBytes = LIMITS.maxOriginalBytes,
): string | null {
  if (file.type.startsWith("video/")) return "Los vídeos no están permitidos, solo fotos.";
  const typeOk = file.type ? IMAGE_TYPES.includes(file.type) : IMAGE_EXTENSIONS.test(file.name);
  if (!typeOk) return "Formato no compatible. Usa JPG, PNG, WebP o HEIC.";
  if (file.size > maxBytes) return `La foto pesa más de ${Math.round(maxBytes / 1024 / 1024)} MB.`;
  if (file.size === 0) return "El archivo está vacío.";
  return null;
}

export interface QuestionInput {
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  category: string;
  order: number;
  active: boolean;
}

export function validateQuestion(input: unknown): { value?: QuestionInput; error?: string } {
  if (!input || typeof input !== "object") return { error: "Pregunta no válida." };
  const q = input as Record<string, unknown>;
  const text = typeof q.text === "string" ? q.text.trim() : "";
  const options = Array.isArray(q.options) ? q.options.map((o) => (typeof o === "string" ? o.trim() : "")) : [];
  const correctIndex = Number(q.correctIndex);
  if (text.length < 5 || text.length > 300) return { error: "El enunciado debe tener entre 5 y 300 caracteres." };
  if (options.length !== LIMITS.quizOptions || options.some((o) => !o || o.length > 120))
    return { error: "Hacen falta 4 respuestas de hasta 120 caracteres." };
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return { error: "Las respuestas deben ser distintas." };
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= LIMITS.quizOptions)
    return { error: "Indica cuál es la respuesta correcta." };
  const explanation = typeof q.explanation === "string" ? q.explanation.trim().slice(0, 300) : "";
  const category = typeof q.category === "string" && q.category.trim() ? q.category.trim().slice(0, 40) : "General";
  const order = Number.isFinite(Number(q.order)) ? Math.round(Number(q.order)) : 0;
  return { value: { text, options, correctIndex, explanation, category, order, active: q.active !== false } };
}

export function sanitizeSettings(input: unknown, base: AppSettings = DEFAULT_SETTINGS): AppSettings {
  const s = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const bool = (k: keyof AppSettings) => (typeof s[k] === "boolean" ? (s[k] as boolean) : (base[k] as boolean));
  const int = (k: keyof AppSettings, min: number, max: number) => {
    const n = Number(s[k]);
    return Number.isInteger(n) && n >= min && n <= max ? n : (base[k] as number);
  };
  return {
    uploadsOpen: bool("uploadsOpen"),
    anecdotesOpen: bool("anecdotesOpen"),
    votingOpen: bool("votingOpen"),
    quizOpen: bool("quizOpen"),
    maxPhotosPerGuest: int("maxPhotosPerGuest", 0, 200),
    maxAnecdotesPerGuest: int("maxAnecdotesPerGuest", 0, 50),
    maxVotesPerGuest: int("maxVotesPerGuest", 1, 50),
    anecdoteModeration: s.anecdoteModeration === "pre" || s.anecdoteModeration === "post" ? s.anecdoteModeration : base.anecdoteModeration,
    quizSaveResults: bool("quizSaveResults"),
    quizRevealAnswers: bool("quizRevealAnswers"),
    quizShowLeaderboard: bool("quizShowLeaderboard"),
  };
}
