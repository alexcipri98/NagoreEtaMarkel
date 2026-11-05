import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore";
import { withBasePath } from "../base-path";
import { ensureUser, getFirebase } from "../firebase/client";
import type { Anecdote, AppSettings, Photo, QuizLeaderboardEntry, QuizResult } from "../types";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../validation";
import { ApiError, type Capabilities, type DataRepository, type PhotoPage, type QuizData } from "./repository";
import { shared } from "./shared";

function millis(value: unknown) {
  return value && typeof value === "object" && "toMillis" in value ? (value as { toMillis: () => number }).toMillis() : Date.now();
}

function toAnecdote(id: string, a: DocumentData): Anecdote {
  return {
    id,
    authorId: a.authorId,
    authorName: a.authorName,
    text: a.text,
    createdAt: millis(a.createdAt),
    voteCount: Math.max(0, Number(a.voteCount ?? 0)),
    status: a.status,
  };
}

function toPhoto(id: string, p: DocumentData): Photo {
  return {
    id,
    authorId: p.authorId,
    authorName: p.authorName,
    category: p.category,
    caption: p.caption ?? "",
    createdAt: millis(p.createdAt),
    width: Number(p.width) || 1000,
    height: Number(p.height) || 1000,
    bytes: Number(p.bytes) || 0,
    publicId: p.publicId,
    thumbUrl: p.thumbUrl,
    fullUrl: p.fullUrl,
  };
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const user = await ensureUser();
  let res: Response;
  try {
    res = await fetch(withBasePath(path), {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError("Sin conexión. Comprueba tu cobertura o el wifi.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Algo ha fallado. Inténtalo de nuevo.", res.status);
  return data as T;
}

function uploadWithProgress(url: string, form: FormData, onProgress: (f: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = "El almacenamiento de fotos ha rechazado la subida.";
      try {
        message = JSON.parse(xhr.responseText)?.error?.message ? `${message} (${JSON.parse(xhr.responseText).error.message})` : message;
      } catch {}
      reject(new ApiError(message, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError("Se ha cortado la conexión durante la subida."));
    xhr.ontimeout = () => reject(new ApiError("La subida ha tardado demasiado."));
    xhr.timeout = 120_000;
    xhr.send(form);
  });
}

interface SignResponse {
  cloudName: string;
  apiKey: string;
  signature: string;
  params: Record<string, string | number>;
}

const firstPageCache = new Map<string, { page: PhotoPage; at: number }>();

export const firebaseRepository: DataRepository = {
  mode: "live",

  async connect(profile) {
    const user = await ensureUser();
    await api("/api/guest", { method: "POST", body: profile });
    return { uid: user.uid };
  },

  async capabilities() {
    try {
      const res = await fetch(withBasePath("/api/status"), { cache: "no-store" });
      return (await res.json()) as Capabilities;
    } catch {
      return { server: false, uploads: false };
    }
  },

  subscribeSettings(cb, onError) {
    return shared<AppSettings>(
      "settings",
      (emit, fail) =>
        onSnapshot(
          doc(getFirebase().db, "config", "app"),
          (snap) => emit(sanitizeSettings(snap.data(), DEFAULT_SETTINGS)),
          fail,
        ),
      cb,
      onError,
    );
  },

  subscribeMyStats(uid, cb, onError) {
    return shared(
      `stats:${uid}`,
      (emit, fail) =>
        onSnapshot(
          doc(getFirebase().db, "guests", uid),
          (snap) =>
            emit({
              photoCount: Math.max(0, Number(snap.get("photoCount") ?? 0)),
              anecdoteCount: Math.max(0, Number(snap.get("anecdoteCount") ?? 0)),
              votesUsed: Math.max(0, Number(snap.get("votesUsed") ?? 0)),
            }),
          fail,
        ),
      cb,
      onError,
    );
  },

  async listPhotos({ category, mine, pageSize }, uid, { cursor, fresh } = {}) {
    const key = `${category}|${mine}|${pageSize}|${uid}`;
    const cached = firstPageCache.get(key);
    if (!cursor && !fresh && cached && Date.now() - cached.at < 60_000) return cached.page;
    const constraints: QueryConstraint[] = [where("status", "==", "visible")];
    if (category !== "todas") constraints.push(where("category", "==", category));
    if (mine) constraints.push(where("authorId", "==", uid));
    constraints.push(orderBy("createdAt", "desc"));
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(pageSize + 1));
    const snap = await getDocs(query(collection(getFirebase().db, "photos"), ...constraints));
    const docs = snap.docs.slice(0, pageSize);
    const page: PhotoPage = {
      photos: docs.map((d) => toPhoto(d.id, d.data())),
      cursor: docs.at(-1) ?? null,
      hasMore: snap.docs.length > pageSize,
    };
    if (!cursor) firstPageCache.set(key, { page, at: Date.now() });
    return page;
  },

  async uploadPhoto({ blob, width, height, category, caption }, onProgress) {
    onProgress(0.02);
    const sign = await api<SignResponse>("/api/photos/sign", { method: "POST" });
    const form = new FormData();
    form.append("file", blob, "foto.jpg");
    for (const [k, v] of Object.entries(sign.params)) form.append(k, String(v));
    form.append("api_key", sign.apiKey);
    form.append("signature", sign.signature);
    await uploadWithProgress(`https://api.cloudinary.com/v1_1/${sign.cloudName}/image/upload`, form, (f) =>
      onProgress(0.05 + f * 0.85),
    );
    const photo = await api<Photo>("/api/photos", {
      method: "POST",
      body: { publicId: sign.params.public_id, category, caption, width, height },
    });
    onProgress(1);
    firstPageCache.clear();
    return photo;
  },

  async deletePhoto(id) {
    await api(`/api/photos/${id}`, { method: "DELETE" });
    firstPageCache.clear();
  },

  subscribeAnecdotes(uid, cb, onError) {
    return shared<Anecdote[]>(
      `anecdotes:${uid}`,
      (emit, fail) => {
        const { db } = getFirebase();
        let published: Anecdote[] | null = null;
        let mine: Anecdote[] = [];
        const push = () => {
          if (!published) return;
          const map = new Map<string, Anecdote>();
          [...published, ...mine].forEach((a) => map.set(a.id, a));
          emit([...map.values()].sort((a, b) => b.createdAt - a.createdAt));
        };
        const stopPublished = onSnapshot(
          query(collection(db, "anecdotes"), where("status", "==", "published"), orderBy("createdAt", "desc"), limit(300)),
          (snap) => {
            published = snap.docs.map((d) => toAnecdote(d.id, d.data()));
            push();
          },
          fail,
        );
        const stopMine = onSnapshot(
          query(collection(db, "anecdotes"), where("authorId", "==", uid), orderBy("createdAt", "desc"), limit(50)),
          (snap) => {
            mine = snap.docs.map((d) => toAnecdote(d.id, d.data())).filter((a) => a.status !== "hidden");
            push();
          },
          fail,
        );
        return () => {
          stopPublished();
          stopMine();
        };
      },
      cb,
      onError,
    );
  },

  createAnecdote(text) {
    return api<Anecdote>("/api/anecdotes", { method: "POST", body: { text } });
  },

  async deleteAnecdote(id) {
    await api(`/api/anecdotes/${id}`, { method: "DELETE" });
  },

  subscribeMyVotes(uid, cb, onError) {
    return shared<Set<string>>(
      `votes:${uid}`,
      (emit, fail) =>
        onSnapshot(
          query(collection(getFirebase().db, "anecdoteVotes"), where("voterId", "==", uid)),
          (snap) => emit(new Set(snap.docs.map((d) => String(d.get("anecdoteId"))))),
          fail,
        ),
      cb,
      onError,
    );
  },

  async vote(id) {
    await api(`/api/anecdotes/${id}/vote`, { method: "POST" });
  },

  async unvote(id) {
    await api(`/api/anecdotes/${id}/vote`, { method: "DELETE" });
  },

  getQuiz() {
    return api<QuizData>("/api/quiz");
  },

  submitQuiz(answers) {
    return api<QuizResult>("/api/quiz/submit", { method: "POST", body: { answers } });
  },

  async getQuizLeaderboard() {
    return (await api<{ entries: QuizLeaderboardEntry[] }>("/api/quiz/leaderboard")).entries;
  },
};
