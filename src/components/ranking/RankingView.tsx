"use client";

import Link from "next/link";
import { useMemo } from "react";
import { rankBy, type Ranked } from "@/lib/ranking";
import type { Anecdote } from "@/lib/types";
import { useAnecdotes } from "../anecdotes/useAnecdotes";
import { VoteButton } from "../anecdotes/VoteButton";
import { useApp } from "../providers/AppProvider";
import { DemoTag, EmptyState, ErrorNotice, PageHeader, Skeleton } from "../ui/Feedback";

const MEDALS: Record<number, { label: string; ring: string; badge: string; lift: string }> = {
  1: { label: "Oro", ring: "border-gold/70 bg-gradient-to-b from-gold/15 to-paper", badge: "bg-gold text-paper", lift: "sm:-translate-y-6" },
  2: { label: "Plata", ring: "border-sage/60 bg-gradient-to-b from-sage-light/50 to-paper", badge: "bg-sage text-paper", lift: "" },
  3: { label: "Bronce", ring: "border-terracotta/50 bg-gradient-to-b from-blush/40 to-paper", badge: "bg-terracotta text-paper", lift: "sm:translate-y-3" },
};

type Props = ReturnType<typeof useAnecdotes>;

function PodiumCard({ entry, ctx, index }: { entry: Ranked<Anecdote>; ctx: Props; index: number }) {
  const { settings } = useApp();
  const medal = MEDALS[entry.position];
  const a = entry.item;
  return (
    <article
      className={`relative flex flex-col rounded-3xl border-2 p-5 pt-8 shadow-card animate-fade-up ${medal.ring} ${medal.lift}`}
      style={{ animationDelay: `${index * 120}ms` }}
    >
      <span
        className={`absolute -top-5 left-1/2 flex h-10 min-w-10 -translate-x-1/2 items-center justify-center rounded-full px-3 font-serif text-xl shadow-card ${medal.badge}`}
        aria-label={`Puesto ${entry.position}${entry.tied ? " (empate)" : ""}`}
      >
        {entry.position}º
      </span>
      <p className="text-center text-[11px] font-semibold tracking-[0.2em] text-muted uppercase">
        {medal.label}
        {entry.tied && " · empate"}
      </p>
      {a.demo && (
        <div className="mt-2 flex justify-center">
          <DemoTag />
        </div>
      )}
      <p className="mt-3 line-clamp-6 font-serif text-lg leading-snug">“{a.text}”</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <p className="min-w-0 truncate text-sm font-medium">{a.authorName}</p>
        <VoteButton
          anecdote={a}
          own={a.authorId === ctx.uid}
          voted={ctx.votes.has(a.id)}
          busy={ctx.pending.has(a.id)}
          disabled={!settings.votingOpen}
          onToggle={() => ctx.toggleVote(a)}
        />
      </div>
    </article>
  );
}

export function RankingView() {
  const ctx = useAnecdotes();
  const { settings } = useApp();
  const { anecdotes, error, retry } = ctx;

  const ranked = useMemo(
    () =>
      anecdotes
        ? rankBy(
            anecdotes.filter((a) => a.status === "published" && a.voteCount > 0),
            (a) => a.voteCount,
            (a, b) => a.createdAt - b.createdAt,
          )
        : null,
    [anecdotes],
  );
  const podium = ranked?.filter((r) => r.position <= 3).slice(0, 3) ?? [];
  const rest = ranked?.slice(podium.length) ?? [];
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Concurso de anécdotas"
        title="El podio de las historias"
        text={`Cada invitado tiene ${settings.maxVotesPerGuest} votos. El ranking se actualiza en directo.`}
      />
      {!settings.votingOpen && (
        <p className="mb-6 rounded-2xl bg-gold/10 px-4 py-3 text-center text-sm">Las votaciones están cerradas. ¡Este es el resultado final!</p>
      )}
      {error ? (
        <ErrorNotice message={error} onRetry={retry} />
      ) : !ranked ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : ranked.length === 0 ? (
        <EmptyState
          title="Aún no hay votos"
          text="El podio está vacío y brillante, esperando a sus campeones. Vota tus anécdotas favoritas."
          action={
            <Link href="/anecdotas" className="btn-accent">
              Ir a votar
            </Link>
          }
        />
      ) : (
        <>
          <div className={`grid gap-8 pt-6 sm:items-end sm:gap-4 ${order.length === 3 ? "sm:grid-cols-3" : order.length === 2 ? "sm:grid-cols-2" : ""}`}>
            {order.map((entry, i) => (
              <div key={entry.item.id} className={podium.length === 3 && entry === podium[0] ? "order-first sm:order-none" : ""}>
                <PodiumCard entry={entry} ctx={ctx} index={i} />
              </div>
            ))}
          </div>
          {rest.length > 0 && (
            <ol className="mt-10 flex flex-col gap-3">
              {rest.map((entry, i) => (
                <li
                  key={entry.item.id}
                  className="card flex items-center gap-4 p-4 animate-fade-up"
                  style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                >
                  <span className="w-10 shrink-0 text-center font-serif text-2xl text-muted">
                    {entry.position}º
                    {entry.tied && <span className="block text-[10px] font-sans uppercase">empate</span>}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-serif text-lg leading-snug">“{entry.item.text}”</p>
                    <p className="mt-1 truncate text-xs text-muted">{entry.item.authorName}</p>
                  </div>
                  <VoteButton
                    anecdote={entry.item}
                    own={entry.item.authorId === ctx.uid}
                    voted={ctx.votes.has(entry.item.id)}
                    busy={ctx.pending.has(entry.item.id)}
                    disabled={!settings.votingOpen}
                    onToggle={() => ctx.toggleVote(entry.item)}
                  />
                </li>
              ))}
            </ol>
          )}
          <p className="mt-8 text-center text-sm text-muted">
            En caso de empate, compartís puesto. Solo aparecen las anécdotas con al menos un voto.{" "}
            <Link href="/anecdotas" className="font-medium text-sage-dark underline underline-offset-4">
              Ver todas
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
