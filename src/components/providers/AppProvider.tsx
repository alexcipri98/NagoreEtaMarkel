"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { friendlyError, repository, type Capabilities } from "@/lib/data";
import type { AppSettings, GuestProfile, GuestStats } from "@/lib/types";
import { DEFAULT_SETTINGS, displayName } from "@/lib/validation";

const PROFILE_KEY = "nem:guest";

type Status = "loading" | "needs-profile" | "connecting" | "ready" | "error";

export interface Toast {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

interface AppContextValue {
  status: Status;
  error: string | null;
  profile: GuestProfile | null;
  name: string;
  uid: string | null;
  mode: typeof repository.mode;
  settings: AppSettings;
  stats: GuestStats;
  capabilities: Capabilities;
  saveProfile: (profile: GuestProfile) => Promise<void>;
  retry: () => void;
  toast: (message: string, tone?: Toast["tone"]) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readProfile(): GuestProfile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");
    return p && typeof p.firstName === "string" && typeof p.lastName === "string" ? p : null;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<GuestStats>({ photoCount: 0, anecdoteCount: 0, votesUsed: 0 });
  const [capabilities, setCapabilities] = useState<Capabilities>({ server: false, uploads: false });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const dismissToast = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback(
    (message: string, tone: Toast["tone"] = "success") => {
      const id = ++toastId.current;
      setToasts((list) => [...list.slice(-2), { id, message, tone }]);
      setTimeout(() => dismissToast(id), tone === "error" ? 6000 : 3500);
    },
    [dismissToast],
  );

  const connect = useCallback(async (p: GuestProfile) => {
    setStatus("connecting");
    setError(null);
    try {
      const { uid } = await repository.connect(p);
      setUid(uid);
      setStatus("ready");
    } catch (e) {
      setError(friendlyError(e));
      setStatus("error");
      throw e;
    }
  }, []);

  useEffect(() => {
    const stored = readProfile();
    queueMicrotask(() => {
      setProfile(stored);
      if (stored) connect(stored).catch(() => undefined);
      else setStatus("needs-profile");
    });
    repository.capabilities().then(setCapabilities);
  }, [connect]);

  useEffect(() => {
    if (status !== "ready" || !uid) return;
    const stopSettings = repository.subscribeSettings(setSettings);
    const stopStats = repository.subscribeMyStats(uid, setStats);
    return () => {
      stopSettings();
      stopStats();
    };
  }, [status, uid]);

  const saveProfile = useCallback(
    async (p: GuestProfile) => {
      const clean = { firstName: p.firstName.trim(), lastName: p.lastName.trim() };
      await connect(clean);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
      setProfile(clean);
    },
    [connect],
  );

  const retry = useCallback(() => {
    if (profile) connect(profile).catch(() => undefined);
    else setStatus("needs-profile");
  }, [connect, profile]);

  const value = useMemo<AppContextValue>(
    () => ({
      status,
      error,
      profile,
      name: profile ? displayName(profile.firstName, profile.lastName) : "",
      uid,
      mode: repository.mode,
      settings,
      stats,
      capabilities,
      saveProfile,
      retry,
      toast,
      toasts,
      dismissToast,
    }),
    [status, error, profile, uid, settings, stats, capabilities, saveProfile, retry, toast, toasts, dismissToast],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de AppProvider");
  return ctx;
}
