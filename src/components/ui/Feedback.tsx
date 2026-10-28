"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useApp } from "../providers/AppProvider";
import { Sprig } from "./Decor";
import { CheckIcon, CloseIcon } from "./Icons";

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Cargando"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-sand/50 ${className}`} />;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card relative mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-10 text-center animate-fade-up">
      <Sprig className="h-14 w-14 text-sage animate-sway" />
      <h3 className="font-serif text-2xl">{title}</h3>
      <p className="text-muted">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-blush bg-blush/25 px-6 py-6 text-center">
      <p className="text-ink">{message}</p>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[70] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-lift animate-fade-up ${
            t.tone === "error" ? "bg-clay text-paper" : t.tone === "info" ? "bg-ink text-paper" : "bg-sage-dark text-paper"
          }`}
        >
          {t.tone === "success" && <CheckIcon className="h-5 w-5 shrink-0" />}
          <span>{t.message}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="Cerrar aviso" className="ml-1 opacity-70 hover:opacity-100">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  locked = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={() => open && onClose()}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onClick={(e) => e.target === ref.current && !locked && onClose()}
      aria-label={title}
      className={`m-auto w-[calc(100%-1.5rem)] ${wide ? "max-w-2xl" : "max-w-md"} rounded-3xl bg-paper p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm open:animate-fade-up`}
    >
      {open && (
        <div className="max-h-[85dvh] overflow-y-auto p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="font-serif text-2xl leading-tight">{title}</h2>
            <button onClick={onClose} disabled={locked} className="-mr-2 -mt-1 rounded-full p-2 text-muted hover:bg-ivory disabled:opacity-40" aria-label="Cerrar">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-muted">{text}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button className="btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button className="btn-primary" onClick={onConfirm} disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function PageHeader({ eyebrow, title, text, children }: { eyebrow: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <header className="mb-8 animate-fade-up">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-2 font-serif text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
      {text && <p className="mt-3 max-w-xl text-muted">{text}</p>}
      {children}
    </header>
  );
}

export function DemoTag({ label = "Ejemplo" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-gold/50 bg-paper/95 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-gold uppercase">
      {label}
    </span>
  );
}

export function timeAgo(ms: number) {
  const diff = Math.max(0, Date.now() - ms);
  const min = Math.round(diff / 60000);
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(ms).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
