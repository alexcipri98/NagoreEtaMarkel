"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { friendlyError, repository } from "@/lib/data";
import type { Anecdote } from "@/lib/types";
import { LIMITS, validateAnecdote } from "@/lib/validation";
import { useApp } from "../providers/AppProvider";
import { ConfirmDialog, DemoTag, EmptyState, ErrorNotice, PageHeader, Skeleton, Spinner, timeAgo } from "../ui/Feedback";
import { TrashIcon, TrophyIcon } from "../ui/Icons";
import { useAnecdotes } from "./useAnecdotes";
import { VoteButton } from "./VoteButton";

const PROMPTS = [
  "Aquella vez que Nagore y Markel…",
  "Nadie lo sabe, pero en aquel viaje…",
  "La primera vez que los vi juntos…",
  "Si hay algo que define a esta pareja es…",
];

function Composer() {
  const { settings, stats, toast } = useApp();
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [placeholder, setPlaceholder] = useState(PROMPTS[0]);
  useEffect(() => {
    queueMicrotask(() => setPlaceholder(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]));
  }, []);
  const error = validateAnecdote(text);
  const length = text.trim().length;
  const limitReached = stats.anecdoteCount >= settings.maxAnecdotesPerGuest;

  if (!settings.anecdotesOpen)
    return <p className="card p-5 text-center text-muted">El buzón de anécdotas está cerrado ahora mismo. ¡Pero puedes seguir votando!</p>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (error) return;
    setBusy(true);
    try {
      const created = await repository.createAnecdote(text);
      setText("");
      setTouched(false);
      toast(created.status === "pending" ? "¡Recibida! Aparecerá cuando los novios la revisen." : "¡Anécdota publicada! Que empiecen los votos.");
    } catch (err) {
      toast(friendlyError(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card relative p-5 sm:p-6 animate-fade-up" noValidate>
      <span className="tape" />
      <label htmlFor="anecdote" className="font-serif text-2xl">
        Cuéntanos una
      </label>
      <textarea
        id="anecdote"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        maxLength={LIMITS.anecdoteMaxLength + 50}
        className="field mt-3 min-h-32 resize-y font-serif text-lg leading-relaxed"
        disabled={busy || limitReached}
        aria-invalid={touched && !!error}
      />
      <div className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className={touched && error ? "text-clay" : "text-muted"}>
          {limitReached
            ? `Has llegado al máximo de ${settings.maxAnecdotesPerGuest} anécdotas.`
            : touched && error
              ? error
              : settings.anecdoteModeration === "pre"
                ? "Los novios revisarán tu anécdota antes de publicarla."
                : "Se publicará con tu nombre."}
        </span>
        <span className={`tabular-nums ${length > LIMITS.anecdoteMaxLength ? "text-clay" : "text-muted"}`}>
          {length}/{LIMITS.anecdoteMaxLength}
        </span>
      </div>
      <button type="submit" className="btn-primary mt-4 w-full sm:w-auto" disabled={busy || limitReached || (touched && !!error)}>
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? "Publicando…" : "Publicar anécdota"}
      </button>
    </form>
  );
}

function AnecdoteCard({
  anecdote,
  index,
  own,
  voted,
  busy,
  votingOpen,
  onVote,
  onDelete,
}: {
  anecdote: Anecdote;
  index: number;
  own: boolean;
  voted: boolean;
  busy: boolean;
  votingOpen: boolean;
  onVote: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="card p-5 sm:p-6 animate-fade-up" style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}>
      <div className="flex flex-wrap items-center gap-2">
        {anecdote.demo && <DemoTag />}
        {anecdote.status === "pending" && (
          <span className="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-muted uppercase">Pendiente de revisión</span>
        )}
      </div>
      <p className="mt-2 whitespace-pre-line font-serif text-xl leading-relaxed text-ink">
        <span className="mr-1 text-3xl leading-none text-terracotta">“</span>
        {anecdote.text}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{own ? `${anecdote.authorName} (tú)` : anecdote.authorName}</p>
          <p className="text-xs text-muted">{anecdote.demo && !own ? "ejemplo" : timeAgo(anecdote.createdAt)}</p>
        </div>
        <div className="flex items-center gap-1">
          {own && (
            <button onClick={onDelete} className="rounded-full p-3 text-muted hover:bg-ivory hover:text-clay" aria-label="Borrar mi anécdota">
              <TrashIcon className="h-5 w-5" />
            </button>
          )}
          <VoteButton anecdote={anecdote} own={own} voted={voted} busy={busy} disabled={!votingOpen} onToggle={onVote} />
        </div>
      </div>
    </article>
  );
}

export function AnecdotesView() {
  const { settings, toast } = useApp();
  const { anecdotes, votes, pending, error, retry, toggleVote, votesLeft, uid } = useAnecdotes();
  const [sort, setSort] = useState<"recent" | "popular">("recent");
  const [toDelete, setToDelete] = useState<Anecdote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const sorted = useMemo(() => {
    if (!anecdotes) return null;
    const list = [...anecdotes];
    return sort === "recent"
      ? list.sort((a, b) => b.createdAt - a.createdAt)
      : list.sort((a, b) => b.voteCount - a.voteCount || a.createdAt - b.createdAt);
  }, [anecdotes, sort]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await repository.deleteAnecdote(toDelete.id);
      toast("Anécdota borrada.");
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
        eyebrow="Anécdotas"
        title="Lo que no sale en las fotos"
        text="Historias divertidas, tiernas o un pelín vergonzosas sobre Nagore y Markel. Las más votadas suben al podio."
      />
      <Composer />

      <div className="mt-10 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-sand bg-paper/80 p-1" role="tablist" aria-label="Ordenar anécdotas">
          {(
            [
              ["recent", "Recientes"],
              ["popular", "Más votadas"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={sort === id}
              onClick={() => setSort(id)}
              className={`min-h-10 rounded-full px-4 text-sm transition ${sort === id ? "bg-sage-dark text-paper" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          {settings.votingOpen ? (
            <>
              Te quedan <strong className="text-terracotta">{votesLeft}</strong> de {settings.maxVotesPerGuest} votos
            </>
          ) : (
            "Votaciones cerradas"
          )}
        </p>
      </div>

      {error ? (
        <ErrorNotice message={error} onRetry={retry} />
      ) : !sorted ? (
        <div className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState title="Silencio sospechoso…" text="Todavía nadie se ha atrevido. Rompe el hielo con la primera anécdota." />
      ) : (
        <div className="flex flex-col gap-4">
          {sorted.map((a, i) => (
            <AnecdoteCard
              key={a.id}
              anecdote={a}
              index={i}
              own={a.authorId === uid}
              voted={votes.has(a.id)}
              busy={pending.has(a.id)}
              votingOpen={settings.votingOpen}
              onVote={() => toggleVote(a)}
              onDelete={() => setToDelete(a)}
            />
          ))}
          <Link href="/ranking" className="btn-ghost mx-auto mt-4">
            <TrophyIcon className="h-5 w-5" /> Ver el ranking
          </Link>
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="¿Borrar tu anécdota?"
        text="Desaparecerá para todos y se devolverán los votos que hubiera recibido."
        confirmLabel="Sí, borrar"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        busy={deleting}
      />
    </div>
  );
}
