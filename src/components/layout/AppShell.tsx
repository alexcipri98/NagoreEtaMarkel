"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useApp } from "../providers/AppProvider";
import { Monogram } from "../ui/Decor";
import { ErrorNotice, Spinner, Toasts } from "../ui/Feedback";
import { CameraIcon, HomeIcon, QuoteIcon, SparkIcon, TrophyIcon, UserIcon } from "../ui/Icons";
import { WelcomeGate } from "./WelcomeGate";

const NAV = [
  { href: "/", label: "Inicio", icon: HomeIcon },
  { href: "/album", label: "Álbum", icon: CameraIcon },
  { href: "/anecdotas", label: "Anécdotas", icon: QuoteIcon },
  { href: "/ranking", label: "Ranking", icon: TrophyIcon },
  { href: "/quiz", label: "Quiz", icon: SparkIcon },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Splash({ label }: { label: string }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 text-sage-dark">
      <Monogram className="text-5xl text-ink animate-fade-in" />
      <Spinner />
      <p className="text-sm text-muted">{label}</p>
    </main>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { status, error, retry, name, mode } = useApp();
  const pathname = usePathname();

  const ready = status === "ready";
  const overlay =
    status === "loading" ? (
      <Splash label="Preparando la fiesta…" />
    ) : status === "needs-profile" ? (
      <WelcomeGate />
    ) : status === "connecting" ? (
      <Splash label="Buscando tu sitio en la mesa…" />
    ) : status === "error" ? (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5">
        <Monogram className="text-5xl" />
        <ErrorNotice message={error ?? "No hemos podido conectar."} onRetry={retry} />
      </main>
    ) : null;

  return (
    <>
      <div
        className={`flex flex-col ${ready ? "min-h-dvh" : "h-dvh overflow-hidden"}`}
        inert={!ready}
        aria-hidden={!ready}
      >
        {mode === "demo" && (
          <div className="bg-gold/15 px-4 py-1.5 text-center text-xs text-ink/80">
            <strong className="font-semibold">Modo demostración:</strong> los datos se guardan solo en este navegador y no se sube nada.
          </div>
        )}
        <header className="sticky top-0 z-40 border-b border-sand/60 bg-cream/80 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="text-3xl leading-none" aria-label="Inicio">
              <Monogram />
            </Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Secciones">
              {NAV.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    isActive(pathname, href) ? "bg-sage-light text-sage-dark" : "text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <Link
              href="/perfil"
              className="flex min-h-10 max-w-[55%] items-center gap-2 rounded-full border border-sand bg-paper/80 py-1 pl-1 pr-3 text-sm transition hover:border-sage"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage-light font-serif text-base text-sage-dark">
                {name.charAt(0).toUpperCase() || <UserIcon />}
              </span>
              <span className="truncate">{name}</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 pt-8 sm:px-6 md:pb-16">{children}</main>
        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-sand/70 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] transition ${
                      active ? "text-sage-dark" : "text-muted"
                    }`}
                  >
                    <span className={`rounded-full px-4 py-1 transition ${active ? "bg-sage-light" : ""}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      {overlay && <div className="fixed inset-0 z-50 overflow-y-auto bg-cream">{overlay}</div>}
      <Toasts />
    </>
  );
}
