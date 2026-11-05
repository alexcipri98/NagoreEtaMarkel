"use client";

import { useEffect, useState, type FormEvent } from "react";
import { friendlyError, repository } from "@/lib/data";
import type { Dedication } from "@/lib/types";
import { LIMITS, validateDedication } from "@/lib/validation";
import { useApp } from "../providers/AppProvider";
import { ConfirmDialog, DemoTag, EmptyState, ErrorNotice, PageHeader, Skeleton, Spinner, timeAgo } from "../ui/Feedback";
import { TrashIcon } from "../ui/Icons";

const PROMPTS = [
  "Querida Nagore, querido Markel…",
  "Lo que os deseo para esta nueva etapa es…",
  "Gracias por dejarnos compartir este día…",
  "Ojalá dentro de muchos años…",
];

function useDedications() {
  const { uid } = useApp();
  const [dedications, setDedications] = useState<Dedication[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    return repository.subscribeDedications(
      uid,
      (list) => {
        setDedications(list);
        setError(null);
      },
      (e) => setError(friendlyError(e)),
    );
  }, [uid, attempt]);

  return { dedications, error, retry: () => setAttempt((a) => a + 1), uid };
}

function Composer() {
  const { settings, stats, toast } = useApp();
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [placeholder, setPlaceholder] = useState(PROMPTS[0]);
  useEffect(() => {
    queueMicrotask(() => setPlaceholder(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]));
  }, []);
  const error = validateDedication(text);
  const length = text.trim().length;
  const limitReached = stats.dedicationCount >= settings.maxDedicationsPerGuest;

  if (!settings.dedicationsOpen)
    return <p className="card p-5 text-center text-muted">El libro de dedicatorias está cerrado ahora mismo, pero puedes seguir leyéndolas.</p>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (error) return;
    setBusy(true);
    try {
      const created = await repository.createDedication(text);
      setText("");
      setTouched(false);
      toast(created.status === "pending" ? "¡Recibida! Aparecerá cuando los novios la revisen." : "¡Gracias! Tu dedicatoria ya está en el libro.");
    } catch (err) {
      toast(friendlyError(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card relative p-5 sm:p-6 animate-fade-up" noValidate>
      <span className="tape" />
      <label htmlFor="dedication" className="font-serif text-2xl">
        Escribe tu dedicatoria
      </label>
      <textarea
        id="dedication"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        maxLength={LIMITS.dedicationMaxLength + 50}
        className="field mt-3 min-h-36 resize-y font-serif text-lg leading-relaxed"
        disabled={busy || limitReached}
        aria-invalid={touched && !!error}
      />
      <div className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className={touched && error ? "text-clay" : "text-muted"}>
          {limitReached
            ? `Has llegado al máximo de ${settings.maxDedicationsPerGuest} dedicatorias.`
            : touched && error
              ? error
              : settings.dedicationModeration === "pre"
                ? "Los novios la revisarán antes de publicarla."
                : "Se publicará firmada con tu nombre."}
        </span>
        <span className={`tabular-nums ${length > LIMITS.dedicationMaxLength ? "text-clay" : "text-muted"}`}>
          {length}/{LIMITS.dedicationMaxLength}
        </span>
      </div>
      <button type="submit" className="btn-primary mt-4 w-full sm:w-auto" disabled={busy || limitReached || (touched && !!error)}>
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? "Enviando…" : "Firmar dedicatoria"}
      </button>
    </form>
  );
}

function DedicationCard({ dedication, index, own, onDelete }: { dedication: Dedication; index: number; own: boolean; onDelete: () => void }) {
  return (
    <article className="card p-5 sm:p-6 animate-fade-up" style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}>
      <div className="flex flex-wrap items-center gap-2">
        {dedication.demo && <DemoTag />}
        {dedication.status === "pending" && (
          <span className="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-muted uppercase">Pendiente de revisión</span>
        )}
      </div>
      <p className="mt-2 whitespace-pre-line font-serif text-xl leading-relaxed text-ink">{dedication.text}</p>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-serif text-lg italic text-terracotta">— {own ? `${dedication.authorName} (tú)` : dedication.authorName}</p>
          <p className="text-xs text-muted">{dedication.demo && !own ? "ejemplo" : timeAgo(dedication.createdAt)}</p>
        </div>
        {own && (
          <button onClick={onDelete} className="rounded-full p-3 text-muted hover:bg-ivory hover:text-clay" aria-label="Borrar mi dedicatoria">
            <TrashIcon className="h-5 w-5" />
          </button>
        )}
      </div>
    </article>
  );
}

export function DedicationsView() {
  const { toast } = useApp();
  const { dedications, error, retry, uid } = useDedications();
  const [toDelete, setToDelete] = useState<Dedication | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await repository.deleteDedication(toDelete.id);
      toast("Dedicatoria borrada.");
      setToDelete(null);
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow="Dedicatorias"
        title="Palabras para los novios"
        text="Un deseo, un recuerdo, un consejo o simplemente un abrazo por escrito. Nagore y Markel lo guardarán para siempre."
      />
      <Composer />

      <div className="mt-10 mb-5 flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl">El libro de firmas</h2>
        {dedications && dedications.length > 0 && (
          <p className="text-sm text-muted">
            {dedications.length} {dedications.length === 1 ? "dedicatoria" : "dedicatorias"}
          </p>
        )}
      </div>

      {error ? (
        <ErrorNotice message={error} onRetry={retry} />
      ) : !dedications ? (
        <div className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : dedications.length === 0 ? (
        <EmptyState title="El libro está en blanco" text="Sé la primera persona en dejar unas palabras a los novios." />
      ) : (
        <div className="flex flex-col gap-4">
          {dedications.map((d, i) => (
            <DedicationCard key={d.id} dedication={d} index={i} own={d.authorId === uid} onDelete={() => setToDelete(d)} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="¿Borrar tu dedicatoria?"
        text="Desaparecerá del libro para todos."
        confirmLabel="Sí, borrar"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        busy={deleting}
      />
    </div>
  );
}
