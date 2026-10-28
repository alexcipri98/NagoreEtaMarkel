import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  type Auth,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "../config";

interface FirebaseClient {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let client: FirebaseClient | null = null;

export function getFirebase(): FirebaseClient {
  if (!isFirebaseConfigured) throw new Error("Firebase no está configurado.");
  if (client) return client;
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  let db: Firestore;
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    db = getFirestore(app);
  }
  client = { app, auth: getAuth(app), db };
  return client;
}

let pendingUser: Promise<User> | null = null;

export function ensureUser(): Promise<User> {
  const { auth } = getFirebase();
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  pendingUser ??= new Promise<User>((resolve, reject) => {
    const stop = onAuthStateChanged(
      auth,
      async (user) => {
        stop();
        try {
          resolve(user ?? (await signInAnonymously(auth)).user);
        } catch (error) {
          reject(error);
        } finally {
          pendingUser = null;
        }
      },
      (error) => {
        pendingUser = null;
        reject(error);
      },
    );
  });
  return pendingUser;
}

export async function signInAdminWithGoogle() {
  const user = await ensureUser();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    if (user.isAnonymous) await linkWithPopup(user, provider);
    else await signInWithPopup(getFirebase().auth, provider);
  } catch (error) {
    const credential = GoogleAuthProvider.credentialFromError(error as never);
    if ((error as { code?: string }).code !== "auth/credential-already-in-use" || !credential) throw error;
    await signInWithCredential(getFirebase().auth, credential);
  }
  await getFirebase().auth.currentUser?.getIdToken(true);
}
