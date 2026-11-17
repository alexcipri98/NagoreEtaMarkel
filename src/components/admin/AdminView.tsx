"use client";

import { useCallback, useEffect, useState } from "react";
import { friendlyError } from "@/lib/data";
import { api } from "@/lib/data/firebase-repository";
import { signInAdminWithGoogle } from "@/lib/firebase/client";
import type { AppSettings, Dedication, Photo, QuizQuestion } from "@/lib/types";
import { useApp } from "../providers/AppProvider";
import { ConfirmDialog, EmptyState, ErrorNotice, PageHeader, Skeleton, Spinner, timeAgo } from "../ui/Feedback";
import { PhotosDownload } from "./PhotosDownload";
import { QuizAdmin } from "./QuizAdmin";

interface Overview {
  settings: AppSettings;
  questions: QuizQuestion[];
  dedications: Dedication[];
  photos: (Photo & { status: string })[];
  stats: { guests: number; quizResults: number; photos: number };
}

type Tab = "ajustes" | "dedicatorias" | "fotos" | "quiz";

const SETTING_TOGGLES: [keyof AppSettings, string, string][] = [
  ["uploadsOpen", "Subidas de fotos abiertas", "Permite añadir fotos al álbum."],
  ["dedicationsOpen", "Libro de dedicatorias abierto", "Permite escribir dedicatorias nuevas."],
  ["quizOpen", "Quiz abierto", "Muestra las preguntas y acepta respuestas."],
  ["quizSaveResults", "Guardar resultados del quiz", "Permite un único intento y una clasificación."],
  ["quizRevealAnswers", "Mostrar respuestas correctas", "Al terminar, cada invitado ve la corrección."],
  ["quizShowLeaderboard", "Publicar clasificación del quiz", "Requiere guardar resultados."],
];

const SETTING_NUMBERS: [keyof AppSettings, string, number, number][] = [
  ["maxPhotosPerGuest", "Fotos por invitado", 0, 200],
  ["maxDedicationsPerGuest", "Dedicatorias por invitado", 0, 50],
];

function SettingsPanel({ initial, onSaved }: { initial: AppSettings; onSaved: (s: AppSettings) => void }) {
  const { toast } = useApp();
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const saved = await api<AppSettings>("/api/admin/settings", { method: "PUT", body: settings });
      onSaved(saved);
      toast("Ajustes guardados.");
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-6">
      <div className="flex flex-col divide-y divide-sand/70">
        {SETTING_TOGGLES.map(([key, label, hint]) => (
          <label key={key} className="flex cursor-pointer items-center justify-between gap-4 py-3">
            <span>
              <span className="block font-medium">{label}</span>
              <span className="text-sm text-muted">{hint}</span>
            </span>
            <input
              type="checkbox"
              className="h-6 w-6 accent-[var(--color-sage-dark)]"
              checked={settings[key] as boolean}
              onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))}
            />
          </label>
        ))}
        <label className="flex items-center justify-between gap-4 py-3">
          <span>
            <span className="block font-medium">Moderación de dedicatorias</span>
            <span className="text-sm text-muted">Previa: no se publican hasta que las apruebes.</span>
          </span>
          <select
            className="field w-auto"
            value={settings.dedicationModeration}
            onChange={(e) => setSettings((s) => ({ ...s, dedicationModeration: e.target.value as AppSettings["dedicationModeration"] }))}
          >
            <option value="post">Posterior</option>
            <option value="pre">Previa</option>
          </select>
        </label>
        {SETTING_NUMBERS.map(([key, label, min, max]) => (
          <label key={key} className="flex items-center justify-between gap-4 py-3">
            <span className="font-medium">{label}</span>
            <input
              type="number"
              min={min}
              max={max}
              className="field w-24 text-center"
              value={settings[key] as number}
              onChange={(e) => setSettings((s) => ({ ...s, [key]: Number(e.target.value) }))}
            />
          </label>
        ))}
      </div>
      <button className="btn-primary mt-6" onClick={save} disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} Guardar ajustes
      </button>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: "bg-sage-light text-sage-dark",
    visible: "bg-sage-light text-sage-dark",
    pending: "bg-gold/20 text-gold",
    hidden: "bg-blush/60 text-clay",
  };
  const labels: Record<string, string> = { published: "Publicada", visible: "Visible", pending: "Pendiente", hidden: "Oculta" };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${styles[status] ?? ""}`}>{labels[status] ?? status}</span>;
}

function Dashboard() {
  const { toast } = useApp();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("quiz");
  const [confirm, setConfirm] = useState<{ title: string; text: string; run: () => Promise<unknown> } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Overview>("/api/admin/overview").then(
      (d) => {
        setData(d);
        setError(null);
      },
      (e) => setError(friendlyError(e)),
    );
  }, []);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      toast(success);
      load();
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  if (error) return <ErrorNotice message={error} onRetry={load} />;
  if (!data) return <Skeleton className="h-96" />;

  const tabs: [Tab, string][] = [
    ["quiz", `Quiz (${data.questions.length})`],
    ["dedicatorias", `Dedicatorias (${data.dedications.length})`],
    ["fotos", `Fotos (${data.stats.photos})`],
    ["ajustes", "Configuración"],
  ];

  return (
    <div>
      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          ["Invitados", data.stats.guests],
          ["Fotos", data.stats.photos],
          ["Quiz jugados", data.stats.quizResults],
        ].map(([label, value]) => (
          <div key={label} className="card px-3 py-4 text-center">
            <p className="font-serif text-3xl">{value}</p>
            <p className="text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Secciones de administración">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-full border px-3 text-sm transition ${tab === id ? "border-sage-dark bg-sage-dark text-paper" : "border-sand bg-paper text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "ajustes" && <SettingsPanel initial={data.settings} onSaved={(settings) => setData({ ...data, settings })} />}

      {tab === "dedicatorias" &&
        (data.dedications.length ? (
          <ul className="flex flex-col gap-3">
            {data.dedications.map((d) => (
              <li key={d.id} className="card p-4">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <StatusBadge status={d.status} /> {d.authorName} · {timeAgo(d.createdAt)}
                </div>
                <p className="mt-2 whitespace-pre-line">{d.text}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {d.status !== "published" && (
                    <button
                      className="btn-ghost min-h-10 px-4 text-sm"
                      disabled={busy}
                      onClick={() => run(() => api(`/api/admin/dedications/${d.id}`, { method: "PATCH", body: { status: "published" } }), "Dedicatoria publicada.")}
                    >
                      Publicar
                    </button>
                  )}
                  {d.status !== "hidden" && (
                    <button
                      className="btn-ghost min-h-10 px-4 text-sm"
                      disabled={busy}
                      onClick={() => run(() => api(`/api/admin/dedications/${d.id}`, { method: "PATCH", body: { status: "hidden" } }), "Dedicatoria oculta.")}
                    >
                      Ocultar
                    </button>
                  )}
                  <button
                    className="btn-ghost min-h-10 px-4 text-sm text-clay"
                    disabled={busy}
                    onClick={() =>
                      setConfirm({ title: "¿Borrar dedicatoria?", text: "Se eliminará definitivamente.", run: () => api(`/api/admin/dedications/${d.id}`, { method: "DELETE" }) })
                    }
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Sin dedicatorias" text="Todavía nadie ha firmado el libro." />
        ))}

      {tab === "fotos" && <PhotosDownload />}

      {tab === "fotos" && data.stats.photos > data.photos.length && (
        <p className="mb-4 text-sm text-muted">
          Se muestran las {data.photos.length} fotos más recientes de {data.stats.photos}.
        </p>
      )}

      {tab === "fotos" &&
        (data.photos.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.photos.map((p) => (
              <li key={p.id} className="card overflow-hidden">
                <img src={p.thumbUrl} alt={p.caption || p.authorName} loading="lazy" className={`aspect-square w-full object-cover ${p.status === "hidden" ? "opacity-40" : ""}`} />
                <div className="p-3">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-muted">{p.authorName}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      className="text-xs font-medium text-sage-dark underline"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => api(`/api/admin/photos/${p.id}`, { method: "PATCH", body: { status: p.status === "hidden" ? "visible" : "hidden" } }),
                          p.status === "hidden" ? "Foto visible." : "Foto oculta.",
                        )
                      }
                    >
                      {p.status === "hidden" ? "Mostrar" : "Ocultar"}
                    </button>
                    <button
                      className="text-xs font-medium text-clay underline"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: "¿Borrar foto?",
                          text: "Se eliminará del álbum y del almacenamiento. No se puede deshacer.",
                          run: () => api(`/api/admin/photos/${p.id}`, { method: "DELETE" }),
                        })
                      }
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Sin fotos" text="El álbum todavía está vacío." />
        ))}

      {tab === "quiz" && <QuizAdmin questions={data.questions} resultsCount={data.stats.quizResults} settings={data.settings} onChange={load} />}

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ""}
        text={confirm?.text ?? ""}
        confirmLabel="Confirmar"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && run(confirm.run, "Hecho.")}
      />
    </div>
  );
}

export function AdminView() {
  const { mode, toast, retry } = useApp();
  const [state, setState] = useState<{ checking: boolean; isAdmin: boolean; email: string | null }>({ checking: true, isAdmin: false, email: null });
  const [signingIn, setSigningIn] = useState(false);

  const check = useCallback(() => {
    if (mode === "demo") return;
    api<{ isAdmin: boolean; email: string | null }>("/api/admin/me").then(
      (r) => setState({ checking: false, ...r }),
      () => setState({ checking: false, isAdmin: false, email: null }),
    );
  }, [mode]);

  useEffect(() => {
    queueMicrotask(check);
  }, [check]);

  async function signIn() {
    setSigningIn(true);
    try {
      await signInAdminWithGoogle();
      retry();
      await check();
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") toast(friendlyError(e), "error");
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Zona privada" title="Administración" text="Preguntas del quiz, moderación y configuración." />
      {mode === "demo" ? (
        <EmptyState
          title="Disponible cuando se conecte Firebase"
          text="La administración necesita un servidor real para comprobar permisos. En modo demostración no hay nada que administrar."
        />
      ) : state.checking ? (
        <Skeleton className="h-40" />
      ) : state.isAdmin ? (
        <Dashboard />
      ) : (
        <div className="card mx-auto max-w-md p-6 text-center">
          <p className="text-muted">
            {state.email
              ? `La cuenta ${state.email} no tiene permisos de administración.`
              : "Solo las personas autorizadas por los novios pueden entrar. Identifícate con tu cuenta de Google."}
          </p>
          <button className="btn-primary mt-6 w-full" onClick={signIn} disabled={signingIn}>
            {signingIn && <Spinner className="h-4 w-4" />} Entrar con Google
          </button>
        </div>
      )}
    </div>
  );
}
