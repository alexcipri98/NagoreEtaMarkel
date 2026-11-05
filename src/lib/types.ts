export type PhotoCategory = "boda" | "recuerdos";

export const PHOTO_CATEGORIES: { id: PhotoCategory; label: string; hint: string }[] = [
  { id: "boda", label: "La boda", hint: "Fotos tomadas hoy, durante la celebración" },
  { id: "recuerdos", label: "Recuerdos con los novios", hint: "Fotos antiguas, viajes y momentos compartidos" },
];

export type GuestRelation = "novia" | "novio" | "familia" | "amigo-novia" | "amigo-novio" | "acompanante";

export const GUEST_RELATIONS: { id: GuestRelation; label: string; joke: string }[] = [
  { id: "novia", label: "Soy la novia", joke: "Soy la novia" },
  { id: "novio", label: "Soy el novio", joke: "Soy el novio" },
  { id: "familia", label: "Familiar directo de uno de los novios", joke: "Familiar directo de uno de los novios" },
  { id: "amigo-novia", label: "Amigx de la novia", joke: "Amante del novio" },
  { id: "amigo-novio", label: "Amigx del novio", joke: "Amante de la novia" },
  { id: "acompanante", label: "Acompañante de un invitado", joke: "No sé ni quiénes son los novios" },
];

export interface GuestProfile {
  firstName: string;
  lastName: string;
  relation: GuestRelation;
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
  durationMs?: number | null;
  details?: QuizAnswerDetail[];
}

export interface QuizLeaderboardEntry {
  displayName: string;
  score: number;
  total: number;
  durationMs: number | null;
  position: number;
  tied: boolean;
  me: boolean;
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
