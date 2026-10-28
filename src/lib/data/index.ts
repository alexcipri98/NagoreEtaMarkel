import { isFirebaseConfigured } from "../config";
import { demoRepository } from "./demo-repository";
import { firebaseRepository } from "./firebase-repository";
import type { DataRepository } from "./repository";

export const repository: DataRepository = isFirebaseConfigured ? firebaseRepository : demoRepository;

export * from "./repository";
