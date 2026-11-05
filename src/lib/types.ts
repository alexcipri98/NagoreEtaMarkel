export type PhotoCategory = "boda" | "recuerdos";

export const PHOTO_CATEGORIES: { id: PhotoCategory; label: string; hint: string }[] = [
  { id: "boda", label: "La boda", hint: "Fotos tomadas hoy, durante la celebración" },
  { id: "recuerdos", label: "Recuerdos con los novios", hint: "Fotos antiguas, viajes y momentos compartidos" },
];

export interface GuestProfile {
  firstName: string;
  lastName: string;
}

export interface Photo {
  id: string;
  authorId: string;
  authorName: string;
  category: PhotoCategory;
  caption: string;
  createdAt: number;
  width: number;
  height: number;
  bytes: number;
  publicId?: string;
  thumbUrl: string;
  fullUrl: string;
  demo?: "sample" | "local";
}

export type DedicationStatus = "published" | "pending" | "hidden";

export interface Dedication {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
  status: DedicationStatus;
  demo?: boolean;
}

export interface PublicQuizQuestion {
  id: string;
  text: string;
  options: string[];
  category: string;
  order: number;
  demo?: boolean;
}

export interface QuizQuestion extends PublicQuizQuestion {
  correctIndex: number;
  explanation?: string;
  active: boolean;
}

export interface QuizAnswerDetail {
  questionId: string;
  selectedIndex: number | null;
  correctIndex?: number;
  correct?: boolean;
  explanation?: string;
}

export interface QuizResult {
  score: number;
  total: number;
  percentage: number;
  createdAt: number;
  saved: boolean;
  details?: QuizAnswerDetail[];
}

export interface QuizLeaderboardEntry {
  displayName: string;
  score: number;
  total: number;
  position: number;
  tied: boolean;
}

export interface AppSettings {
  uploadsOpen: boolean;
  dedicationsOpen: boolean;
  quizOpen: boolean;
  maxPhotosPerGuest: number;
  maxDedicationsPerGuest: number;
  dedicationModeration: "post" | "pre";
  quizSaveResults: boolean;
  quizRevealAnswers: boolean;
  quizShowLeaderboard: boolean;
}

export interface GuestStats {
  photoCount: number;
  dedicationCount: number;
}

export type AppMode = "demo" | "live";
