import type { AppSettings, Dedication, GuestStats, Photo, QuizResult } from "../types";
import { gradeQuiz } from "../quiz";
import { sampleDedications, samplePhotos, sampleQuestions } from "../demo/samples";
import { DEFAULT_SETTINGS, displayName, validateDedication } from "../validation";
import { ApiError, type DataRepository } from "./repository";

const KEY = "nem:demo:v1";

interface DemoState {
  uid: string;
  name: string;
  dedications: Dedication[];
  quiz: QuizResult | null;
  quizStartedAt?: number | null;
}

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return { ...saved, dedications: Array.isArray(saved.dedications) ? saved.dedications : [] };
    }
  } catch {}
  return { uid: `demo-${Math.random().toString(36).slice(2, 10)}`, name: "", dedications: [], quiz: null };
}

let state: DemoState | null = null;
const getState = () => (state ??= load());
const localPhotos: Photo[] = [];
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(getState()));
  } catch {}
  listeners.forEach((l) => l());
}

function watch(fn: () => void) {
  listeners.add(fn);
  fn();
  return () => {
    listeners.delete(fn);
  };
}

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

function stats(): GuestStats {
  return { photoCount: localPhotos.length, dedicationCount: getState().dedications.length };
}

const settings: AppSettings = DEFAULT_SETTINGS;

export const demoRepository: DataRepository = {
  mode: "demo",

  async connect(profile) {
    const s = getState();
    s.name = displayName(profile.firstName, profile.lastName);
    s.dedications = s.dedications.map((d) => ({ ...d, authorName: s.name }));
    save();
    return { uid: s.uid };
  },

  async capabilities() {
    return { server: false, uploads: false };
  },

  subscribeSettings(cb) {
    cb(settings);
    return () => {};
  },

  subscribeMyStats(_uid, cb) {
    return watch(() => cb(stats()));
  },

  async listPhotos({ category, mine, pageSize }, uid, { cursor } = {}) {
    const start = typeof cursor === "number" ? cursor : 0;
    const list = [...localPhotos, ...samplePhotos].filter(
      (p) => (category === "todas" || p.category === category) && (!mine || p.authorId === uid),
    );
    return { photos: list.slice(start, start + pageSize), cursor: start + pageSize, hasMore: list.length > start + pageSize };
  },

  async uploadPhoto({ blob, width, height, category, caption }, onProgress) {
    if (localPhotos.length >= settings.maxPhotosPerGuest) throw new ApiError("Límite de fotos alcanzado (demo).");
    for (let i = 1; i <= 5; i++) {
      await delay(120);
      onProgress(i / 5);
    }
    const url = URL.createObjectURL(blob);
    const s = getState();
    const photo: Photo = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: s.uid,
      authorName: s.name,
      category,
      caption,
      createdAt: Date.now(),
      width,
      height,
      bytes: blob.size,
      thumbUrl: url,
      fullUrl: url,
      demo: "local",
    };
    localPhotos.unshift(photo);
    save();
    return photo;
  },

  async deletePhoto(id) {
    const index = localPhotos.findIndex((p) => p.id === id);
    if (index < 0) throw new ApiError("Solo puedes borrar tus propias fotos.");
    URL.revokeObjectURL(localPhotos[index].thumbUrl);
    localPhotos.splice(index, 1);
    save();
  },

  subscribeDedications(_uid, cb) {
    return watch(() => cb([...getState().dedications, ...sampleDedications].sort((a, b) => b.createdAt - a.createdAt)));
  },

  async createDedication(text) {
    const error = validateDedication(text);
    if (error) throw new ApiError(error);
    await delay();
    const s = getState();
    if (s.dedications.length >= settings.maxDedicationsPerGuest) throw new ApiError("Has llegado al máximo de dedicatorias.");
    const dedication: Dedication = {
      id: `local${Date.now()}`,
      authorId: s.uid,
      authorName: s.name,
      text: text.trim(),
      createdAt: Date.now(),
      status: "published",
      demo: true,
    };
    s.dedications.unshift(dedication);
    save();
    return dedication;
  },

  async deleteDedication(id) {
    const s = getState();
    s.dedications = s.dedications.filter((d) => d.id !== id);
    save();
  },

  async getQuiz() {
    await delay(250);
    const s = getState();
    const playing = !s.quiz && typeof s.quizStartedAt === "number";
    return {
      open: true,
      leaderboard: false,
      questionCount: sampleQuestions.length,
      questions: playing || s.quiz ? demoQuestions() : [],
      elapsedMs: playing ? Date.now() - s.quizStartedAt! : null,
      result: s.quiz,
    };
  },

  async startQuiz() {
    await delay(200);
    const s = getState();
    s.quizStartedAt ??= Date.now();
    save();
    return { questions: demoQuestions(), elapsedMs: Date.now() - s.quizStartedAt };
  },

  async submitQuiz(answers) {
    await delay(400);
    const s = getState();
    if (s.quiz) return s.quiz;
    if (typeof s.quizStartedAt !== "number") throw new ApiError("Pulsa «Empezar el quiz» antes de entregar tus respuestas.");
    const graded = gradeQuiz(sampleQuestions, answers);
    s.quiz = { ...graded, createdAt: Date.now(), saved: false, durationMs: Date.now() - s.quizStartedAt };
    save();
    return s.quiz;
  },

  async getQuizLeaderboard() {
    return [];
  },
};

function demoQuestions() {
  return sampleQuestions.map(({ id, text, options, category, order, demo }) => ({ id, text, options, category, order, demo }));
}

export function resetDemoQuiz() {
  const s = getState();
  s.quiz = null;
  s.quizStartedAt = null;
  save();
}
