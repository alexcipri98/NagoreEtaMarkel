import type { Anecdote, AppSettings, GuestStats, Photo, QuizResult } from "../types";
import { gradeQuiz } from "../quiz";
import { sampleAnecdotes, samplePhotos, sampleQuestions } from "../demo/samples";
import { DEFAULT_SETTINGS, displayName, validateAnecdote } from "../validation";
import { ApiError, type DataRepository } from "./repository";

const KEY = "nem:demo:v1";

interface DemoState {
  uid: string;
  name: string;
  anecdotes: Anecdote[];
  votes: string[];
  quiz: QuizResult | null;
}

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { uid: `demo-${Math.random().toString(36).slice(2, 10)}`, name: "", anecdotes: [], votes: [], quiz: null };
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

function allAnecdotes(): Anecdote[] {
  const s = getState();
  return [...s.anecdotes, ...sampleAnecdotes].map((a) => ({
    ...a,
    voteCount: a.voteCount + (s.votes.includes(a.id) ? 1 : 0),
  }));
}

function stats(): GuestStats {
  const s = getState();
  return { photoCount: localPhotos.length, anecdoteCount: s.anecdotes.length, votesUsed: s.votes.length };
}

const settings: AppSettings = DEFAULT_SETTINGS;

export const demoRepository: DataRepository = {
  mode: "demo",

  async connect(profile) {
    const s = getState();
    s.name = displayName(profile.firstName, profile.lastName);
    s.anecdotes = s.anecdotes.map((a) => ({ ...a, authorName: s.name }));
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

  subscribeAnecdotes(_uid, cb) {
    return watch(() => cb(allAnecdotes().sort((a, b) => b.createdAt - a.createdAt)));
  },

  async createAnecdote(text) {
    const error = validateAnecdote(text);
    if (error) throw new ApiError(error);
    await delay();
    const s = getState();
    if (s.anecdotes.length >= settings.maxAnecdotesPerGuest) throw new ApiError("Has llegado al máximo de anécdotas.");
    const anecdote: Anecdote = {
      id: `local${Date.now()}`,
      authorId: s.uid,
      authorName: s.name,
      text: text.trim(),
      createdAt: Date.now(),
      voteCount: 0,
      status: "published",
      demo: true,
    };
    s.anecdotes.unshift(anecdote);
    save();
    return anecdote;
  },

  async deleteAnecdote(id) {
    const s = getState();
    s.anecdotes = s.anecdotes.filter((a) => a.id !== id);
    save();
  },

  subscribeMyVotes(_uid, cb) {
    return watch(() => cb(new Set(getState().votes)));
  },

  async vote(id) {
    await delay(200);
    const s = getState();
    const anecdote = allAnecdotes().find((a) => a.id === id);
    if (!anecdote) throw new ApiError("Esa anécdota ya no está disponible.");
    if (anecdote.authorId === s.uid) throw new ApiError("No vale votar tu propia anécdota.");
    if (s.votes.includes(id)) return;
    if (s.votes.length >= settings.maxVotesPerGuest)
      throw new ApiError(`Ya has usado tus ${settings.maxVotesPerGuest} votos. Retira uno para apoyar otra anécdota.`);
    s.votes.push(id);
    save();
  },

  async unvote(id) {
    await delay(200);
    const s = getState();
    s.votes = s.votes.filter((v) => v !== id);
    save();
  },

  async getQuiz() {
    await delay(250);
    return {
      open: true,
      leaderboard: false,
      questions: sampleQuestions.map(({ id, text, options, category, order, demo }) => ({ id, text, options, category, order, demo })),
      result: getState().quiz,
    };
  },

  async submitQuiz(answers) {
    await delay(400);
    const s = getState();
    if (s.quiz) return s.quiz;
    const graded = gradeQuiz(sampleQuestions, answers);
    s.quiz = { ...graded, createdAt: Date.now(), saved: false };
    save();
    return s.quiz;
  },

  async getQuizLeaderboard() {
    return [];
  },
};

export function resetDemoQuiz() {
  getState().quiz = null;
  save();
}
