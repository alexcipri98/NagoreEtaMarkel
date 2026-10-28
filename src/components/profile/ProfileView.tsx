"use client";

import Link from "next/link";
import { useApp } from "../providers/AppProvider";
import { PageHeader } from "../ui/Feedback";
import { ProfileForm } from "./ProfileForm";

export function ProfileView() {
  const { profile, saveProfile, toast, stats, settings, mode, capabilities } = useApp();
  const items = [
    ["Fotos compartidas", `${stats.photoCount} / ${settings.maxPhotosPerGuest}`],
    ["Anécdotas", `${stats.anecdoteCount} / ${settings.maxAnecdotesPerGuest}`],
    ["Votos usados", `${stats.votesUsed} / ${settings.maxVotesPerGuest}`],
  ];

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow="Tu perfil" title="Así te verán los demás" text="Tu nombre aparecerá en las fotos y anécdotas que publiques a partir de ahora." />
      <div className="grid grid-cols-3 gap-3 animate-fade-up">
        {items.map(([label, value]) => (
          <div key={label} className="card px-3 py-4 text-center">
            <p className="font-serif text-2xl">{value}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>

      <section className="card mt-6 p-6 animate-fade-up">
        <h2 className="mb-4 font-serif text-2xl">Cambiar mis datos</h2>
        <ProfileForm
          key={`${profile?.firstName}-${profile?.lastName}`}
          initial={profile}
          submitLabel="Guardar cambios"
          onSubmit={async (p) => {
            await saveProfile(p);
            toast("Datos actualizados. Las publicaciones nuevas llevarán este nombre.");
          }}
        />
      </section>

      <section className="mt-6 space-y-3 rounded-3xl border border-sand/70 bg-ivory/60 p-6 text-sm text-muted animate-fade-up">
        <h2 className="font-serif text-xl text-ink">Sobre tu identidad</h2>
        <p>
          No usamos contraseñas. Tu nombre se guarda en este navegador y, por debajo, la web te asigna un identificador
          anónimo para saber qué fotos, anécdotas y votos son tuyos.
        </p>
        <p>
          Si borras los datos del navegador o entras desde otro móvil, tendrás que volver a identificarte y la web te verá
          como un invitado nuevo. El nombre no se verifica: confiamos en vosotros.
        </p>
        <p>
          Estado:{" "}
          <strong className="text-ink">
            {mode === "demo"
              ? "modo demostración (nada sale de este navegador)"
              : capabilities.uploads
                ? "conectado; subidas de fotos activas"
                : "conectado; subidas de fotos pendientes de activar"}
          </strong>
        </p>
        <p>
          ¿Organizas la boda?{" "}
          <Link href="/admin" className="font-medium text-sage-dark underline underline-offset-4">
            Zona de administración
          </Link>
        </p>
      </section>
    </div>
  );
}
