"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { friendlyError } from "@/lib/data";
import { api } from "@/lib/data/firebase-repository";
import { IMPORT_EXAMPLE, parseQuestionsText } from "@/lib/quiz-import";
import type { AppSettings, QuizLeaderboardEntry, QuizQuestion } from "@/lib/types";
import { validateQuestion, type QuestionInput } from "@/lib/validation";
import { useApp } from "../providers/AppProvider";
import { LeaderboardList } from "../quiz/QuizView";
import { ConfirmDialog, EmptyState, ErrorNotice, Modal, Skeleton, Spinner } from "../ui/Feedback";
import { CheckIcon, ChevronIcon, PlusIcon, RetryIcon, TrashIcon, TrophyIcon } from "../ui/Icons";

const LETTERS = ["A", "B", "C", "D"];

function blankQuestion(order: number, category: string): QuestionInput {
  return { text: "", options: ["", "", "", ""], correctIndex: 0, explanation: "", category, order, active: true };
}

function QuestionEditor({
  initial,
  editingId,
  categories,
  nextOrder,
  onSaved,
  onCancel,
}: {
  initial: QuestionInput;
  editingId: string | null;
  categories: string[];
  nextOrder: () => number;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { toast } = useApp();
  const [q, setQ] = useState<QuestionInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent, another: boolean) {
    e.preventDefault();
    const { value, error } = validateQuestion(q);
    if (!value) return setError(error ?? "Revisa la pregunta.");
    setBusy(true);
    setError(null);
    try {
      await api(editingId ? `/api/admin/quiz/${editingId}` : "/api/admin/quiz", { method: editingId ? "PUT" : "POST", body: value });
      toast(editingId ? "Pregunta actualizada." : "Pregunta añadida al quiz.");
      onSaved();
      if (another) setQ(blankQuestion(nextOrder() + 1, value.category));
      else onCancel();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => save(e, false)} className="card flex flex-col gap-4 p-5 sm:p-6 animate-fade-up">
      <h3 className="font-serif text-2xl">{editingId ? "Editar pregunta" : "Nueva pregunta"}</h3>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Pregunta</span>
        <textarea
          className="field min-h-20"
          value={q.text}
          onChange={(e) => setQ({ ...q, text: e.target.value })}
          placeholder="¿Dónde fue su primera cita?"
          autoFocus
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Respuestas · pulsa la letra de la correcta</legend>
        {q.options.map((option, i) => {
          const correct = q.correctIndex === i;
          return (
            <div key={i} className={`flex items-center gap-2 rounded-2xl border-2 p-1.5 pr-2 transition ${correct ? "border-sage-dark bg-sage-light/50" : "border-transparent"}`}>
              <button
                type="button"
                onClick={() => setQ({ ...q, correctIndex: i })}
                aria-pressed={correct}
                aria-label={`Marcar la respuesta ${LETTERS[i]} como correcta`}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-serif text-lg transition ${
                  correct ? "bg-sage-dark text-paper" : "bg-ivory text-muted hover:bg-sage-light"
                }`}
              >
                {correct ? <CheckIcon className="h-5 w-5" /> : LETTERS[i]}
              </button>
              <input
                className="field"
                value={option}
                placeholder={`Respuesta ${LETTERS[i]}`}
                onChange={(e) => setQ({ ...q, options: q.options.map((o, j) => (j === i ? e.target.value : o)) })}
              />
            </div>
          );
        })}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">
          Explicación <span className="font-normal text-muted">(opcional, se muestra al terminar)</span>
        </span>
        <input className="field" value={q.explanation} onChange={(e) => setQ({ ...q, explanation: e.target.value })} />
      </label>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Categoría</span>
          <input className="field" list="quiz-categories" value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })} />
          <datalist id="quiz-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="flex items-center gap-3 self-end pb-3">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--color-sage-dark)]"
            checked={q.active}
            onChange={(e) => setQ({ ...q, active: e.target.checked })}
          />
          Visible en el quiz
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-blush/30 px-4 py-2 text-sm">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        {!editingId && (
          <button type="button" className="btn-ghost" onClick={(e) => save(e, true)} disabled={busy}>
            Guardar y añadir otra
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Guardar
        </button>
      </div>
    </form>
  );
}

function ImportDialog({ open, onClose, firstOrder, onImported }: { open: boolean; onClose: () => void; firstOrder: number; onImported: () => void }) {
  const { toast } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseQuestionsText(text, firstOrder) : null), [text, firstOrder]);

  async function importAll() {
    if (!parsed?.questions.length) return;
    setBusy(true);
    try {
      const { imported } = await api<{ imported: number }>("/api/admin/quiz/import", { method: "POST", body: { questions: parsed.questions } });
      toast(`${imported} ${imported === 1 ? "pregunta importada" : "preguntas importadas"}.`);
      setText("");
      onImported();
      onClose();
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Importar varias preguntas" wide locked={busy}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="rounded-2xl bg-ivory p-4 text-muted">
          <p className="font-medium text-ink">Formato</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Una pregunta por bloque, separadas por una línea en blanco.</li>
            <li>Primera línea: la pregunta. Opcional: categoría entre corchetes al principio.</li>
            <li>Después, 4 respuestas, una por línea. Marca la correcta con <strong className="text-ink">*</strong> delante.</li>
            <li>Opcional: una línea que empiece por <strong className="text-ink">&gt;</strong> con la explicación.</li>
          </ul>
          <button type="button" className="mt-2 font-medium text-sage-dark underline underline-offset-4" onClick={() => setText(IMPORT_EXAMPLE)}>
            Cargar un ejemplo
          </button>
        </div>
        <textarea
          className="field min-h-56 font-mono text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={IMPORT_EXAMPLE}
          disabled={busy}
        />
        {parsed && (
          <div className="flex flex-col gap-2">
            <p className={parsed.questions.length ? "text-sage-dark" : "text-muted"}>
              {parsed.questions.length} {parsed.questions.length === 1 ? "pregunta lista" : "preguntas listas"} para importar.
            </p>
            {parsed.errors.length > 0 && (
              <ul role="alert" className="list-disc space-y-0.5 rounded-2xl bg-blush/30 py-3 pl-8 pr-4">
                {parsed.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={importAll} disabled={busy || !parsed?.questions.length}>
            {busy && <Spinner className="h-4 w-4" />}
            Importar {parsed?.questions.length || ""} {parsed?.errors.length ? "válidas" : ""}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function GameControl({ settings, activeCount, onChange }: { settings: AppSettings; activeCount: number; onChange: () => void }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<QuizLeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRanking = useCallback(() => {
    api<{ entries: QuizLeaderboardEntry[] }>("/api/admin/quiz/results").then(
      (r) => {
        setEntries(r.entries);
        setError(null);
      },
      (e) => setError(friendlyError(e)),
    );
  }, []);

  useEffect(() => {
    queueMicrotask(loadRanking);
    if (!settings.quizOpen) return;
    const id = setInterval(loadRanking, 15_000);
    return () => clearInterval(id);
  }, [loadRanking, settings.quizOpen]);

  async function update(patch: Partial<AppSettings>, done: string) {
    setBusy(true);
    try {
      await api("/api/admin/settings", { method: "PUT", body: patch });
      toast(done);
      onChange();
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const status = settings.quizOpen ? "Abierto: los invitados pueden jugar" : settings.quizShowLeaderboard ? "Cerrado y clasificación publicada" : "Cerrado";

  return (
    <section className="card flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Control del juego</p>
          <p className="mt-1 flex items-center gap-2 font-serif text-2xl">
            <span className={`h-3 w-3 rounded-full ${settings.quizOpen ? "bg-sage-dark animate-pulse" : "bg-sand"}`} />
            {status}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {settings.quizOpen ? (
            <button className="btn-primary" disabled={busy} onClick={() => update({ quizOpen: false }, "Quiz cerrado. Ya no se aceptan respuestas.")}>
              Cerrar el quiz
            </button>
          ) : (
            <button
              className="btn-accent"
              disabled={busy || !activeCount}
              onClick={() => update({ quizOpen: true, quizShowLeaderboard: false }, "¡Quiz abierto! Ya pueden jugar.")}
            >
              Abrir el quiz
            </button>
          )}
          <button
            className="btn-ghost"
            disabled={busy || (!settings.quizSaveResults && !settings.quizShowLeaderboard)}
            onClick={() =>
              update(
                { quizShowLeaderboard: !settings.quizShowLeaderboard },
                settings.quizShowLeaderboard ? "Clasificación oculta para los invitados." : "¡Clasificación publicada!",
              )
            }
          >
            <TrophyIcon className="h-5 w-5" /> {settings.quizShowLeaderboard ? "Ocultar clasificación" : "Publicar clasificación"}
          </button>
        </div>
      </div>
      <p className="text-sm text-muted">
        {!activeCount
          ? "Añade al menos una pregunta visible para poder abrir el quiz."
          : !settings.quizSaveResults
            ? "Activa «Guardar resultados del quiz» en Configuración para que haya clasificación."
            : "Abre el quiz cuando quieras que jueguen; al terminar, ciérralo y publica la clasificación. Gana quien más acierta y, si empatan, quien tardó menos."}
      </p>

      <div className="border-t border-sand/60 pt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="font-serif text-xl">Clasificación {settings.quizShowLeaderboard ? "(publicada)" : "(solo la ves tú)"}</h3>
          <button className="btn-ghost min-h-10 px-3 text-sm" onClick={loadRanking}>
            <RetryIcon className="h-4 w-4" /> Actualizar
          </button>
        </div>
        {error ? <ErrorNotice message={error} onRetry={loadRanking} /> : entries ? <LeaderboardList entries={entries} /> : <Skeleton className="h-24" />}
      </div>
    </section>
  );
}

export function QuizAdmin({
  questions,
  resultsCount,
  settings,
  onChange,
}: {
  questions: QuizQuestion[];
  resultsCount: number;
  settings: AppSettings;
  onChange: () => void;
}) {
  const { toast } = useApp();
  const [editor, setEditor] = useState<{ id: string | null; initial: QuestionInput; key: number } | null>(null);
  const editorKey = useRef(0);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; run: () => Promise<unknown>; done: string } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const sorted = useMemo(() => [...questions].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)), [questions]);
  const categories = useMemo(() => [...new Set(questions.map((q) => q.category))].sort(), [questions]);
  const maxOrder = sorted.length ? Math.max(...sorted.map((q) => q.order)) : 0;
  const activeCount = questions.filter((q) => q.active).length;

  function openNew() {
    setEditor({ id: null, initial: blankQuestion(maxOrder + 1, categories[0] ?? "General"), key: ++editorKey.current });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openEdit(q: QuizQuestion) {
    const { id, text, options, correctIndex, explanation, category, order, active } = q;
    setEditor({ id, initial: { text, options, correctIndex, explanation: explanation ?? "", category, order, active }, key: ++editorKey.current });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function patch(id: string, body: { active?: boolean; order?: number }) {
    await api(`/api/admin/quiz/${id}`, { method: "PATCH", body });
  }

  async function quick(id: string, action: () => Promise<unknown>, success?: string) {
    setBusyId(id);
    try {
      await action();
      if (success) toast(success);
      onChange();
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  function move(index: number, delta: -1 | 1) {
    if (!sorted[index + delta]) return;
    const next = [...sorted];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    const changes = next.map((q, i) => ({ q, order: i + 1 })).filter(({ q, order }) => q.order !== order);
    quick(sorted[index].id, () => Promise.all(changes.map(({ q, order }) => patch(q.id, { order }))));
  }

  async function runConfirm() {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      await confirm.run();
      toast(confirm.done);
      onChange();
      setConfirm(null);
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <GameControl key={resultsCount} settings={settings} activeCount={activeCount} onChange={onChange} />
      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-serif text-2xl">
            {activeCount} de {questions.length} {questions.length === 1 ? "pregunta visible" : "preguntas visibles"}
          </p>
          <p className="text-sm text-muted">
            {resultsCount} {resultsCount === 1 ? "invitado ha" : "invitados han"} jugado ya ·{" "}
            <Link href="/quiz" className="text-sage-dark underline underline-offset-4">
              ver el quiz
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-accent" onClick={openNew}>
            <PlusIcon className="h-5 w-5" /> Nueva pregunta
          </button>
          <button className="btn-ghost" onClick={() => setImporting(true)}>
            Importar varias
          </button>
        </div>
      </div>

      {resultsCount > 0 && (
        <p className="rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
          Ya hay resultados guardados. Si cambias preguntas, quien ya jugó conserva su puntuación.{" "}
          <button
            className="font-medium text-clay underline underline-offset-4"
            onClick={() =>
              setConfirm({
                title: "¿Reiniciar los resultados del quiz?",
                text: `Se borrarán los ${resultsCount} resultados guardados y todos podrán volver a jugar. Útil después de hacer pruebas.`,
                run: () => api("/api/admin/quiz/results", { method: "DELETE" }),
                done: "Resultados del quiz reiniciados.",
              })
            }
          >
            Reiniciar resultados
          </button>
        </p>
      )}

      {editor && (
        <QuestionEditor
          key={editor.key}
          initial={editor.initial}
          editingId={editor.id}
          categories={categories}
          nextOrder={() => maxOrder + 1}
          onSaved={onChange}
          onCancel={() => setEditor(null)}
        />
      )}

      {sorted.length === 0 && !editor ? (
        <EmptyState
          title="El quiz está vacío"
          text="Añade las preguntas una a una o pega todas de golpe con «Importar varias»."
          action={
            <button className="btn-accent" onClick={openNew}>
              <PlusIcon className="h-5 w-5" /> Primera pregunta
            </button>
          }
        />
      ) : (
        <ol className="flex flex-col gap-3">
          {sorted.map((q, i) => (
            <li key={q.id} className={`card p-4 sm:p-5 ${q.active ? "" : "opacity-60"} ${busyId === q.id ? "animate-pulse" : ""}`}>
              <div className="flex items-start gap-3">
                <span className="font-serif text-2xl leading-none text-terracotta">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="rounded-full bg-ivory px-2 py-0.5">{q.category}</span>
                    {!q.active && <span className="rounded-full bg-sand px-2 py-0.5 font-semibold uppercase">Oculta</span>}
                  </div>
                  <p className="mt-1.5 font-medium">{q.text}</p>
                  <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                    {q.options.map((o, j) => (
                      <li key={j} className={j === q.correctIndex ? "flex items-center gap-1 font-semibold text-sage-dark" : "text-muted"}>
                        {j === q.correctIndex && <CheckIcon className="h-4 w-4" />}
                        {LETTERS[j]}. {o}
                      </li>
                    ))}
                  </ol>
                  {q.explanation && <p className="mt-2 text-sm italic text-muted">{q.explanation}</p>}
                </div>
                <div className="flex shrink-0 flex-col">
                  <button
                    className="rounded-full p-2 text-muted hover:bg-ivory disabled:opacity-30"
                    disabled={i === 0 || !!busyId}
                    onClick={() => move(i, -1)}
                    aria-label="Subir"
                  >
                    <ChevronIcon className="h-5 w-5 -rotate-90" />
                  </button>
                  <button
                    className="rounded-full p-2 text-muted hover:bg-ivory disabled:opacity-30"
                    disabled={i === sorted.length - 1 || !!busyId}
                    onClick={() => move(i, 1)}
                    aria-label="Bajar"
                  >
                    <ChevronIcon className="h-5 w-5 rotate-90" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-sand/60 pt-3 text-sm">
                <button className="font-medium text-sage-dark underline underline-offset-4" onClick={() => openEdit(q)}>
                  Editar
                </button>
                <button
                  className="font-medium text-sage-dark underline underline-offset-4"
                  disabled={!!busyId}
                  onClick={() => quick(q.id, () => patch(q.id, { active: !q.active }), q.active ? "Pregunta ocultada." : "Pregunta visible.")}
                >
                  {q.active ? "Ocultar" : "Mostrar"}
                </button>
                <button
                  className="ml-auto flex items-center gap-1 font-medium text-clay"
                  onClick={() =>
                    setConfirm({
                      title: "¿Borrar esta pregunta?",
                      text: q.text,
                      run: () => api(`/api/admin/quiz/${q.id}`, { method: "DELETE" }),
                      done: "Pregunta borrada.",
                    })
                  }
                >
                  <TrashIcon className="h-4 w-4" /> Borrar
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <ImportDialog open={importing} onClose={() => setImporting(false)} firstOrder={maxOrder + 1} onImported={onChange} />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ""}
        text={confirm?.text ?? ""}
        confirmLabel="Confirmar"
        busy={confirmBusy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
