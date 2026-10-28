"use client";

import type { Anecdote } from "@/lib/types";
import { HeartIcon } from "../ui/Icons";

export function VoteButton({
  anecdote,
  voted,
  busy,
  own,
  disabled,
  onToggle,
}: {
  anecdote: Anecdote;
  voted: boolean;
  busy: boolean;
  own: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const label = own ? "Tu anécdota" : voted ? "Quitar voto" : "Votar";
  return (
    <button
      onClick={onToggle}
      disabled={own || busy || disabled || anecdote.status !== "published"}
      aria-pressed={voted}
      aria-label={`${label}. ${anecdote.voteCount} votos`}
      title={own ? "No puedes votar tu propia anécdota" : undefined}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition active:scale-95 disabled:cursor-not-allowed ${
        voted
          ? "border-terracotta bg-terracotta text-paper"
          : own
            ? "border-sand bg-ivory text-muted"
            : "border-sand bg-paper text-ink hover:border-terracotta hover:text-terracotta"
      } ${busy ? "opacity-60" : ""}`}
    >
      <HeartIcon filled={voted} className={`h-5 w-5 ${voted ? "animate-pop" : ""}`} key={String(voted)} />
      <span className="tabular-nums">{anecdote.voteCount}</span>
    </button>
  );
}
