import type {
  AppMode,
  AppSettings,
  Dedication,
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
  questionCount: number;
  questions: PublicQuizQuestion[];
  elapsedMs: number | null;
  result: QuizResult | null;
}

export interface QuizStart {
  questions: PublicQuizQuestion[];
  elapsedMs: number;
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
  subscribeDedications(uid: string, cb: (dedications: Dedication[]) => void, onError?: ErrorHandler): Unsubscribe;
  createDedication(text: string): Promise<Dedication>;
  deleteDedication(id: string): Promise<void>;
  getQuiz(): Promise<QuizData>;
  startQuiz(): Promise<QuizStart>;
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
