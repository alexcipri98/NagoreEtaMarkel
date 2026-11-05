"use client";

import { useCallback, useEffect, useState } from "react";
import { APP_MODE } from "@/lib/config";
import { friendlyError, repository, type QuizData } from "@/lib/data";
import { resetDemoQuiz } from "@/lib/data/demo-repository";
import type { QuizAnswers } from "@/lib/quiz";
import { formatDuration, quizVerdict } from "@/lib/quiz";
import type { QuizLeaderboardEntry, QuizResult } from "@/lib/types";
import { useApp } from "../providers/AppProvider";
import { FloralDivider, Sprig } from "../ui/Decor";
import { ConfirmDialog, DemoTag, EmptyState, ErrorNotice, PageHeader, Skeleton, Spinner } from "../ui/Feedback";
import { CheckIcon, ChevronIcon, CloseIcon, RetryIcon, TrophyIcon } from "../ui/Icons";

const PROGRESS_KEY = `nem:quiz:progress:${APP_MODE}`;
const RESULT_KEY = `nem:quiz:result:${APP_MODE}`;
const LETTERS = ["A", "B", "C", "D"];
const PODIUM = ["bg-gold/20 text-gold", "bg-sand text-ink", "bg-blush/50 text-clay"];

interface Progress {
  index: number;
  answers: QuizAnswers;
}

function Stopwatch({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{formatDuration(Math.max(0, now - since)).split(",")[0]}</span>;
}

function loadJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function ScoreRing({ percentage }: { percentage: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-40 w-40">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-sand)" strokeWidth="8" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="var(--color-terracotta)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percentage / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-serif text-5xl">{percentage}%</span>
    </div>
  );
}

export function LeaderboardList({ entries }: { entries: QuizLeaderboardEntry[] }) {
  if (!entries.length) return <p className="text-center text-muted">Aún no ha terminado nadie.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {entries.map((e, i) => (
        <li
          key={i}
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${e.me ? "bg-sage-light ring-2 ring-sage-dark/40" : "bg-ivory"}`}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-serif text-lg ${PODIUM[e.position - 1] ?? "text-terracotta"}`}
          >
            {e.position}º
          </span>
          <span className="min-w-0 flex-1 truncate">
            {e.displayName}
            {e.me && <span className="text-muted"> (tú)</span>}
          </span>
          <span className="flex flex-col items-end text-right leading-tight">
            <span className="tabular-nums font-medium">
              {e.score}/{e.total}
            </span>
            <span className="tabular-nums text-xs text-muted">{e.durationMs === null ? "—" : formatDuration(e.durationMs)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Leaderboard() {
  const [entries, setEntries] = useState<QuizLeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    repository.getQuizLeaderboard().then(
      (list) => {
        setEntries(list);
        setError(null);
      },
      (e) => setError(friendlyError(e)),
    );
  }, [attempt]);

  return (
    <section className="card mt-8 p-5 sm:p-6 animate-fade-up">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-serif text-2xl">
          <TrophyIcon className="h-6 w-6 text-gold" /> Clasificación
        </h3>
        <button className="btn-ghost min-h-10 px-3 text-sm" onClick={() => setAttempt((a) => a + 1)} aria-label="Actualizar clasificación">
          <RetryIcon className="h-4 w-4" /> Actualizar
        </button>
      </div>
      <p className="mb-4 text-sm text-muted">Gana quien más acierta. Si hay empate, quien lo hizo en menos tiempo.</p>
      {error ? <ErrorNotice message={error} /> : entries ? <LeaderboardList entries={entries} /> : <Skeleton className="h-40" />}
    </section>
  );
}

function Results({ result, data, leaderboard, onReset }: { result: QuizResult; data: QuizData; leaderboard: boolean; onReset?: () => void }) {
  const verdict = quizVerdict(result.percentage);
  const byId = new Map(data.questions.map((q) => [q.id, q]));
  const details = (result.details ?? []).filter((d) => byId.has(d.questionId));
  const revealed = details.some((d) => d.correctIndex !== undefined);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="card relative overflow-hidden p-6 text-center sm:p-10 animate-fade-up">
        <Sprig className="absolute -left-4 -top-4 h-28 w-28 -rotate-12 text-sage/25" />
        <p className="eyebrow">Tu resultado</p>
        <div className="mt-6">
          <ScoreRing percentage={result.percentage} />
        </div>
        <p className="mt-4 text-muted">
          <strong className="text-ink">{result.score}</strong> de {result.total} respuestas correctas
          {typeof result.durationMs === "number" && (
            <>
              {" "}
              en <strong className="tabular-nums text-ink">{formatDuration(result.durationMs)}</strong>
            </>
          )}
        </p>
        <h2 className="mt-4 font-serif text-4xl">{verdict.title}</h2>
        <p className="mx-auto mt-2 max-w-sm text-muted">{verdict.text}</p>
        {onReset && (
          <button className="btn-ghost mt-6" onClick={onReset}>
            Repetir (solo en demo)
          </button>
        )}
        {!result.saved && (
          <p className="mt-4 text-xs text-muted">Este resultado se guarda solo en este navegador.</p>
        )}
        {result.saved && !leaderboard && (
          <p className="mt-6 text-sm text-muted">La clasificación se publicará cuando los novios cierren el quiz.</p>
        )}
      </div>

      {leaderboard && <Leaderboard />}

      {details.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-4 font-serif text-2xl">{revealed ? "Las respuestas" : "Tus respuestas"}</h3>
          {!revealed && <p className="mb-4 text-sm text-muted">Las respuestas correctas se desvelarán más adelante. ¡Paciencia!</p>}
          <ol className="flex flex-col gap-3">
            {details.map((d, i) => {
              const q = byId.get(d.questionId)!;
              return (
                <li key={d.questionId} className="card p-4 animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                  <div className="flex items-start gap-3">
                    {revealed && (
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          d.correct ? "bg-sage-light text-sage-dark" : "bg-blush/60 text-clay"
                        }`}
                      >
                        {d.correct ? <CheckIcon className="h-4 w-4" /> : <CloseIcon className="h-4 w-4" />}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium">{q.text}</p>
                      <p className="mt-1 text-sm text-muted">
                        Tu respuesta: {d.selectedIndex === null ? "sin responder" : q.options[d.selectedIndex]}
                      </p>
                      {revealed && !d.correct && d.correctIndex !== undefined && (
                        <p className="text-sm text-sage-dark">Correcta: {q.options[d.correctIndex]}</p>
                      )}
                      {revealed && d.explanation && <p className="mt-1 text-sm italic text-muted">{d.explanation}</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

export function QuizView() {
  const { uid, mode, toast, settings } = useApp();
  const [data, setData] = useState<QuizData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress>({ index: 0, answers: {} });
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => {
    setError(null);
    repository.getQuiz().then(
      (d) => {
        setData(d);
        setResult(d.result ?? loadJson<QuizResult>(RESULT_KEY));
        setStartedAt(d.elapsedMs === null ? null : Date.now() - d.elapsedMs);
        const saved = loadJson<Progress>(PROGRESS_KEY);
        if (saved && d.elapsedMs !== null)
          setProgress({ index: Math.min(saved.index ?? 0, Math.max(0, d.questions.length - 1)), answers: saved.answers ?? {} });
      },
      (e) => setError(friendlyError(e)),
    );
  }, []);

  useEffect(() => {
    if (uid) queueMicrotask(load);
  }, [uid, load, settings.quizOpen]);

  useEffect(() => {
    if (startedAt !== null) localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  }, [progress, startedAt]);

  async function start() {
    setStarting(true);
    try {
      const { questions, elapsedMs } = await repository.startQuiz();
      setData((d) => d && { ...d, questions, questionCount: questions.length, elapsedMs });
      setProgress({ index: 0, answers: {} });
      setStartedAt(Date.now() - elapsedMs);
    } catch (e) {
      toast(friendlyError(e), "error");
      load();
    } finally {
      setStarting(false);
    }
  }

  async function submit() {
    if (!data) return;
    setSubmitting(true);
    try {
      const r = await repository.submitQuiz(progress.answers);
      setResult(r);
      if (!r.saved) localStorage.setItem(RESULT_KEY, JSON.stringify(r));
      localStorage.removeItem(PROGRESS_KEY);
      setConfirming(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setSubmitting(false);
    }
  }

  function resetDemo() {
    resetDemoQuiz();
    localStorage.removeItem(RESULT_KEY);
    localStorage.removeItem(PROGRESS_KEY);
    setResult(null);
    setStartedAt(null);
    setProgress({ index: 0, answers: {} });
    setData((d) => d && { ...d, questions: [], elapsedMs: null });
  }

  if (error) return <ErrorNotice message={error} onRetry={load} />;
  if (!data)
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64" />
      </div>
    );

  if (result)
    return <Results result={result} data={data} leaderboard={settings.quizShowLeaderboard} onReset={mode === "demo" ? resetDemo : undefined} />;

  if (!settings.quizOpen)
    return settings.quizShowLeaderboard ? (
      <div className="mx-auto max-w-2xl">
        <PageHeader eyebrow="Quiz" title="¡Se acabó el quiz!" text="Estos son los que mejor conocen a Nagore y Markel." />
        <Leaderboard />
      </div>
    ) : (
      <EmptyState title="El quiz está cerrado" text="Los novios lo abrirán en el momento perfecto. Mantente atento." />
    );
  if (!data.questionCount)
    return <EmptyState title="Las preguntas están en camino" text="Nagore y Markel están preparando preguntas a traición. Vuelve en un rato." />;

  const total = data.questions.length;
  const answered = Object.keys(progress.answers).length;
  const isDemo = mode === "demo";

  if (startedAt === null || !total)
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader eyebrow="Quiz" title="¿Cuánto sabes de Nagore y Markel?" />
        <div className="card relative p-6 sm:p-8 animate-fade-up">
          <span className="tape" />
          {isDemo && (
            <p className="mb-5 rounded-2xl bg-gold/10 px-4 py-3 text-sm">
              <DemoTag /> Estas son <strong>preguntas de ejemplo</strong> para probar el sistema. No contienen datos reales sobre los novios.
            </p>
          )}
          <h2 className="font-serif text-2xl">Cómo se juega</h2>
          <ul className="mt-4 flex flex-col gap-3 text-muted">
            <li className="flex gap-3">
              <span className="font-serif text-xl text-terracotta">1</span> {data.questionCount} preguntas con cuatro respuestas posibles.
            </li>
            <li className="flex gap-3">
              <span className="font-serif text-xl text-terracotta">2</span> Puedes ir adelante y atrás y cambiar de opinión.
            </li>
            <li className="flex gap-3">
              <span className="font-serif text-xl text-terracotta">3</span>
              <span>
                <strong className="text-ink">El tiempo cuenta.</strong> El cronómetro arranca al pulsar «Empezar» y no se para aunque
                salgas. Si dos personas aciertan lo mismo, gana la más rápida.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-serif text-xl text-terracotta">4</span> Al terminar, confirmas y ves tu resultado. Solo hay un intento.
            </li>
          </ul>
          <FloralDivider className="my-6" />
          <button className="btn-accent w-full" onClick={start} disabled={starting}>
            {starting && <Spinner className="h-4 w-4" />} Empezar el quiz
          </button>
        </div>
      </div>
    );

  const question = data.questions[progress.index];
  const selected = progress.answers[question.id];
  const isLast = progress.index === total - 1;

  function choose(optionIndex: number) {
    setProgress((p) => ({ ...p, answers: { ...p.answers, [question.id]: optionIndex } }));
  }
  function go(delta: number) {
    setProgress((p) => ({ ...p, index: Math.min(total - 1, Math.max(0, p.index + delta)) }));
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6">
        <div className="flex items-center justify-between text-sm text-muted">
          <span>
            Pregunta <strong className="text-ink">{progress.index + 1}</strong> de {total}
          </span>
          <span>
            {answered} respondidas · <Stopwatch since={startedAt} />
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand/70" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}>
          <div className="h-full rounded-full bg-sage-dark transition-all duration-500" style={{ width: `${((progress.index + 1) / total) * 100}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Saltar a una pregunta">
          {data.questions.map((q, i) => (
            <button
              key={q.id}
              onClick={() => setProgress((p) => ({ ...p, index: i }))}
              aria-label={`Pregunta ${i + 1}${q.id in progress.answers ? ", respondida" : ""}`}
              className={`h-2.5 w-6 rounded-full transition ${
                i === progress.index ? "bg-terracotta" : q.id in progress.answers ? "bg-sage" : "bg-sand"
              }`}
            />
          ))}
        </div>
      </div>

      <section key={question.id} className="card p-6 sm:p-8 animate-fade-up" aria-live="polite">
        <div className="flex items-center gap-2">
          <p className="eyebrow">{question.category}</p>
          {question.demo && <DemoTag />}
        </div>
        <h2 className="mt-3 font-serif text-3xl leading-tight">{question.text}</h2>
        <div className="mt-6 flex flex-col gap-3" role="radiogroup" aria-label="Respuestas">
          {question.options.map((option, i) => (
            <button
              key={i}
              role="radio"
              aria-checked={selected === i}
              onClick={() => choose(i)}
              className={`flex min-h-14 items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.99] ${
                selected === i ? "border-sage-dark bg-sage-light/60" : "border-sand bg-paper hover:border-sage"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-serif text-lg ${
                  selected === i ? "bg-sage-dark text-paper" : "bg-ivory text-muted"
                }`}
              >
                {LETTERS[i]}
              </span>
              <span>{option}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button className="btn-ghost" onClick={() => go(-1)} disabled={progress.index === 0}>
          <ChevronIcon className="h-4 w-4 rotate-180" /> Anterior
        </button>
        {isLast ? (
          <button className="btn-accent" onClick={() => setConfirming(true)}>
            Terminar
          </button>
        ) : (
          <button className="btn-primary" onClick={() => go(1)}>
            Siguiente <ChevronIcon className="h-4 w-4" />
          </button>
        )}
      </div>
      {!isLast && answered === total && (
        <button className="mt-4 w-full text-center text-sm font-medium text-terracotta underline underline-offset-4" onClick={() => setConfirming(true)}>
          Ya lo has respondido todo: terminar ahora
        </button>
      )}

      <ConfirmDialog
        open={confirming}
        title="¿Entregamos el examen?"
        text={
          answered < total
            ? `Te quedan ${total - answered} preguntas sin responder y contarán como fallo. Solo hay un intento.`
            : "Has respondido todas las preguntas. Una vez entregues, no podrás cambiar las respuestas."
        }
        confirmLabel={submitting ? "Corrigiendo…" : "Entregar"}
        onConfirm={submit}
        onCancel={() => setConfirming(false)}
        busy={submitting}
      />
      {submitting && (
        <div className="sr-only" role="status">
          <Spinner /> Corrigiendo
        </div>
      )}
    </div>
  );
}
