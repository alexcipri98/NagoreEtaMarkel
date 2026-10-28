import type {
  Anecdote,
  AppMode,
  AppSettings,
  GuestProfile,
  GuestStats,
  Photo,
  PhotoCategory,
  PublicQuizQuestion,
  QuizLeaderboardEntry,
  QuizResult,
} from "../types";
import type { QuizAnswers } from "../quiz";

export type Unsubscribe = () => void;
export type ErrorHandler = (error: Error) => void;

export interface PhotoQuery {
  category: PhotoCategory | "todas";
  mine: boolean;
  pageSize: number;
}

export interface PhotoPage {
  photos: Photo[];
  cursor: unknown;
  hasMore: boolean;
}

export interface PhotoUpload {
  blob: Blob;
  width: number;
  height: number;
  category: PhotoCategory;
  caption: string;
}

export interface QuizData {
  open: boolean;
  leaderboard: boolean;
  questions: PublicQuizQuestion[];
  result: QuizResult | null;
}

export interface Capabilities {
  server: boolean;
  uploads: boolean;
}

export interface DataRepository {
  mode: AppMode;
  connect(profile: GuestProfile): Promise<{ uid: string }>;
  capabilities(): Promise<Capabilities>;
  subscribeSettings(cb: (settings: AppSettings) => void, onError?: ErrorHandler): Unsubscribe;
  subscribeMyStats(uid: string, cb: (stats: GuestStats) => void, onError?: ErrorHandler): Unsubscribe;
  listPhotos(query: PhotoQuery, uid: string, options?: { cursor?: unknown; fresh?: boolean }): Promise<PhotoPage>;
  uploadPhoto(input: PhotoUpload, onProgress: (fraction: number) => void): Promise<Photo>;
  deletePhoto(id: string): Promise<void>;
  subscribeAnecdotes(uid: string, cb: (anecdotes: Anecdote[]) => void, onError?: ErrorHandler): Unsubscribe;
  createAnecdote(text: string): Promise<Anecdote>;
  deleteAnecdote(id: string): Promise<void>;
  subscribeMyVotes(uid: string, cb: (anecdoteIds: Set<string>) => void, onError?: ErrorHandler): Unsubscribe;
  vote(anecdoteId: string): Promise<void>;
  unvote(anecdoteId: string): Promise<void>;
  getQuiz(): Promise<QuizData>;
  submitQuiz(answers: QuizAnswers): Promise<QuizResult>;
  getQuizLeaderboard(): Promise<QuizLeaderboardEntry[]>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

export function friendlyError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  const code = (error as { code?: string })?.code ?? "";
  if (code === "permission-denied") return "No tienes permiso para ver esto. Recarga la página.";
  if (code === "unavailable" || code === "auth/network-request-failed") return "Sin conexión. Comprueba tu cobertura o el wifi.";
  if (code === "resource-exhausted") return "Hemos alcanzado el límite gratuito de hoy. Vuelve a intentarlo más tarde.";
  if (code === "failed-precondition") return "Falta configurar un índice de la base de datos. Avisa a los novios.";
  if (code === "auth/operation-not-allowed") return "El acceso de invitados no está activado en Firebase.";
  if (error instanceof Error && error.message) return error.message;
  return "Algo ha fallado. Inténtalo de nuevo.";
}
