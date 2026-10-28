import "server-only";
import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { Anecdote, AppSettings, Photo, QuizQuestion } from "@/lib/types";
import { DEFAULT_SETTINGS, sanitizeSettings } from "@/lib/validation";
import { HttpError } from "./http";

export const COL = {
  guests: "guests",
  photos: "photos",
  anecdotes: "anecdotes",
  votes: "anecdoteVotes",
  questions: "quizQuestions",
  results: "quizResults",
  config: "config",
} as const;

export const MAX_TOTAL_PHOTOS = Number(process.env.MAX_TOTAL_PHOTOS) || 2500;
export const MAX_STORED_PHOTO_BYTES = (Number(process.env.MAX_STORED_PHOTO_KB) || 1500) * 1024;
export const SIGNATURE_RETRY_ALLOWANCE = 10;
export const ANECDOTE_MIN_INTERVAL_MS = 15_000;

export const settingsRef = (db: Firestore) => db.collection(COL.config).doc("app");
export const statsRef = (db: Firestore) => db.collection(COL.config).doc("stats");

let settingsCache: { value: AppSettings; at: number } | null = null;

export async function getSettings(db: Firestore, fresh = false): Promise<AppSettings> {
  if (!fresh && settingsCache && Date.now() - settingsCache.at < 10_000) return settingsCache.value;
  const snap = await settingsRef(db).get();
  const value = sanitizeSettings(snap.data(), DEFAULT_SETTINGS);
  settingsCache = { value, at: Date.now() };
  return value;
}

export function clearSettingsCache() {
  settingsCache = null;
}

let questionsCache: { value: QuizQuestion[]; at: number } | null = null;

export async function getQuestions(db: Firestore, fresh = false): Promise<QuizQuestion[]> {
  if (!fresh && questionsCache && Date.now() - questionsCache.at < 30_000) return questionsCache.value;
  const snap = await db.collection(COL.questions).get();
  const value = snap.docs
    .map((d) => {
      const q = d.data();
      return {
        id: d.id,
        text: String(q.text ?? ""),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctIndex: Number(q.correctIndex ?? -1),
        explanation: q.explanation ? String(q.explanation) : "",
        category: String(q.category ?? "General"),
        order: Number(q.order ?? 0),
        active: q.active !== false,
      } satisfies QuizQuestion;
    })
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  questionsCache = { value, at: Date.now() };
  return value;
}

export function clearQuestionsCache() {
  questionsCache = null;
}

export interface GuestDoc {
  displayName: string;
  photoCount: number;
  anecdoteCount: number;
  votesUsed: number;
  signedCount: number;
  lastAnecdoteAt: number;
}

export async function getGuestInTx(tx: Transaction, db: Firestore, uid: string): Promise<GuestDoc> {
  const snap = await tx.get(db.collection(COL.guests).doc(uid));
  if (!snap.exists) throw new HttpError(403, "Antes de participar, dinos cómo te llamas.");
  const g = snap.data()!;
  return {
    displayName: String(g.displayName ?? "Invitado"),
    photoCount: Math.max(0, Number(g.photoCount ?? 0)),
    anecdoteCount: Math.max(0, Number(g.anecdoteCount ?? 0)),
    votesUsed: Math.max(0, Number(g.votesUsed ?? 0)),
    signedCount: Math.max(0, Number(g.signedCount ?? 0)),
    lastAnecdoteAt: toMillis(g.lastAnecdoteAt),
  };
}

export function toMillis(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value) return (value as { toMillis: () => number }).toMillis();
  return typeof value === "number" ? value : 0;
}

export function serializeAnecdote(id: string, a: FirebaseFirestore.DocumentData): Anecdote {
  return {
    id,
    authorId: String(a.authorId),
    authorName: String(a.authorName),
    text: String(a.text),
    createdAt: toMillis(a.createdAt),
    voteCount: Math.max(0, Number(a.voteCount ?? 0)),
    status: a.status,
  };
}

export function serializePhoto(id: string, p: FirebaseFirestore.DocumentData): Photo & { status: string } {
  return {
    id,
    authorId: String(p.authorId),
    authorName: String(p.authorName),
    category: p.category,
    caption: String(p.caption ?? ""),
    createdAt: toMillis(p.createdAt),
    width: Number(p.width ?? 0),
    height: Number(p.height ?? 0),
    bytes: Number(p.bytes ?? 0),
    publicId: String(p.publicId),
    thumbUrl: String(p.thumbUrl),
    fullUrl: String(p.fullUrl),
    status: String(p.status),
  };
}

export async function retireAnecdote(
  db: Firestore,
  anecdoteId: string,
  action: "hide" | "delete" | { status: "published" | "pending" },
  requireAuthor?: string,
) {
  await db.runTransaction(async (tx) => {
    const ref = db.collection(COL.anecdotes).doc(anecdoteId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "Esa anécdota ya no existe.");
    const data = snap.data()!;
    if (requireAuthor && data.authorId !== requireAuthor) throw new HttpError(403, "Solo puedes borrar tus propias anécdotas.");
    if (typeof action === "object") {
      tx.update(ref, { status: action.status });
      return;
    }
    const votes = await tx.get(db.collection(COL.votes).where("anecdoteId", "==", anecdoteId));
    for (const vote of votes.docs) {
      tx.delete(vote.ref);
      tx.set(db.collection(COL.guests).doc(vote.data().voterId), { votesUsed: FieldValue.increment(-1) }, { merge: true });
    }
    if (action === "delete") {
      tx.delete(ref);
      tx.set(db.collection(COL.guests).doc(data.authorId), { anecdoteCount: FieldValue.increment(-1) }, { merge: true });
    } else {
      tx.update(ref, { status: "hidden", voteCount: 0 });
    }
  });
}

export async function removePhotoRecord(db: Firestore, photoId: string, requireAuthor?: string) {
  const ref = db.collection(COL.photos).doc(photoId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, "Esa foto ya no existe.");
  const data = snap.data()!;
  if (requireAuthor && data.authorId !== requireAuthor) throw new HttpError(403, "Solo puedes borrar tus propias fotos.");
  return {
    publicId: String(data.publicId),
    commit: async () => {
      const batch = db.batch();
      batch.delete(ref);
      batch.set(
        db.collection(COL.guests).doc(data.authorId),
        { photoCount: FieldValue.increment(-1), signedCount: FieldValue.increment(-1) },
        { merge: true },
      );
      batch.set(statsRef(db), { photoCount: FieldValue.increment(-1) }, { merge: true });
      await batch.commit();
    },
  };
}
