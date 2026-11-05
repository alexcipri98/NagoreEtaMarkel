"use client";

import { relationJoke } from "@/lib/validation";
import { useApp } from "../providers/AppProvider";
import { ProfileForm } from "../profile/ProfileForm";
import { FloralDivider, Sprig } from "../ui/Decor";

export function WelcomeGate() {
  const { saveProfile, profile, mode, toast } = useApp();
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      <Sprig className="absolute -left-6 top-10 h-40 w-40 -rotate-12 text-sage/40 animate-sway" />
      <Sprig className="absolute -right-8 bottom-6 h-48 w-48 rotate-[160deg] text-terracotta/25" />
      <div className="relative w-full max-w-sm">
        <div className="text-center animate-fade-up">
          <p className="eyebrow">Bienvenido a la boda de</p>
          <h1 className="mt-3 font-serif text-6xl leading-none">
            Nagore <span className="italic text-terracotta">&amp;</span> Markel
          </h1>
          <FloralDivider className="my-6" />
          <p className="text-muted">
            Antes de entrar, dinos quién eres para que tus fotos y dedicatorias lleven tu nombre.
          </p>
        </div>
        <div className="card mt-8 p-6 animate-fade-up [animation-delay:120ms]">
          <ProfileForm
            initial={profile}
            submitLabel="Entrar a la celebración"
            onSubmit={async (p) => {
              await saveProfile(p);
              toast(
                <div className="flex flex-col gap-2.5 py-1">
                  <p>Se han guardado tus datos:</p>
                  <dl className="flex flex-col gap-1.5">
                    {[
                      ["Nombre", p.firstName.trim()],
                      ["Apellido", p.lastName.trim()],
                      ["Relación con los novios", <u key="r" className="underline-offset-2">{relationJoke(p.relation)}</u>],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt className="inline font-bold">{label}:</dt> <dd className="inline">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>,
                "success",
                8000,
              );
            }}
          />
          <p className="mt-4 text-center text-xs leading-relaxed text-muted">
            Sin contraseñas ni cuentas. Guardamos tu nombre solo en este navegador.
            {mode === "demo" && " Ahora mismo la web está en modo demostración."}
          </p>
        </div>
      </div>
    </main>
  );
}
