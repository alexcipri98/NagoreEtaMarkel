"use client";

import { useCallback, useEffect, useState } from "react";
import { friendlyError, repository } from "@/lib/data";
import type { Anecdote } from "@/lib/types";
import { useApp } from "../providers/AppProvider";

export function useAnecdotes() {
  const { uid, toast, settings } = useApp();
  const [anecdotes, setAnecdotes] = useState<Anecdote[] | null>(null);
  const [votes, setVotes] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    const onError = (e: Error) => setError(friendlyError(e));
    const stopA = repository.subscribeAnecdotes(
      uid,
      (list) => {
        setAnecdotes(list);
        setError(null);
      },
      onError,
    );
    const stopV = repository.subscribeMyVotes(uid, setVotes, onError);
    return () => {
      stopA();
      stopV();
    };
  }, [uid, attempt]);

  const toggleVote = useCallback(
    async (anecdote: Anecdote) => {
      if (pending.has(anecdote.id)) return;
      const voted = votes.has(anecdote.id);
      if (!voted && votes.size >= settings.maxVotesPerGuest) {
        toast(`Ya has usado tus ${settings.maxVotesPerGuest} votos. Quita uno para apoyar esta.`, "info");
        return;
      }
      setPending((s) => new Set(s).add(anecdote.id));
      try {
        if (voted) await repository.unvote(anecdote.id);
        else await repository.vote(anecdote.id);
        toast(voted ? "Voto retirado." : "¡Voto registrado!");
      } catch (e) {
        toast(friendlyError(e), "error");
      } finally {
        setPending((s) => {
          const next = new Set(s);
          next.delete(anecdote.id);
          return next;
        });
      }
    },
    [pending, votes, settings.maxVotesPerGuest, toast],
  );

  return {
    anecdotes,
    votes,
    pending,
    error,
    retry: () => setAttempt((a) => a + 1),
    toggleVote,
    votesLeft: Math.max(0, settings.maxVotesPerGuest - votes.size),
    uid,
  };
}
