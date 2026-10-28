"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { repository } from "@/lib/data";
import type { Photo } from "@/lib/types";
import { useApp } from "../providers/AppProvider";
import { FloralDivider, Sprig } from "../ui/Decor";
import { CameraIcon, ChevronIcon, QuoteIcon, SparkIcon, TrophyIcon } from "../ui/Icons";

const SECTIONS = [
  {
    href: "/anecdotas",
    icon: QuoteIcon,
    title: "Anécdotas",
    text: "Esa historia que solo tú conoces. Tierna, épica o un poco vergonzosa.",
    tint: "bg-blush/40 text-clay",
  },
  {
    href: "/ranking",
    icon: TrophyIcon,
    title: "Ranking",
    text: "Vota tus anécdotas favoritas y descubre cuál se lleva el oro.",
    tint: "bg-gold/15 text-gold",
  },
  {
    href: "/quiz",
    icon: SparkIcon,
    title: "Quiz",
    text: "¿Cuánto sabes de Nagore y Markel? Demuéstralo.",
    tint: "bg-sage-light text-sage-dark",
  },
];

function Polaroid({ photo, index }: { photo?: Photo; index: number }) {
  const rotations = ["-rotate-6", "rotate-3", "-rotate-2"];
  const offsets = ["translate-y-3", "-translate-y-2", "translate-y-5"];
  return (
    <div
      className={`relative w-28 shrink-0 bg-paper p-2 pb-6 shadow-lift sm:w-36 ${rotations[index]} ${offsets[index]} animate-fade-up`}
      style={{ animationDelay: `${200 + index * 120}ms` }}
    >
      <span className="tape" />
      <div className="aspect-[4/5] overflow-hidden bg-ivory">
        {photo ? (
          <img src={photo.thumbUrl} alt={photo.caption || `Foto de ${photo.authorName}`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Sprig className="h-10 w-10 text-sage/60" />
          </div>
        )}
      </div>
    </div>
  );
}

export function HomeView() {
  const { profile, uid, stats, settings } = useApp();
  const [photos, setPhotos] = useState<Photo[]>([]);

  useEffect(() => {
    if (!uid) return;
    repository.listPhotos({ category: "todas", mine: false, pageSize: 3 }, uid).then(
      (page) => setPhotos(page.photos),
      () => undefined,
    );
  }, [uid]);

  return (
    <div className="flex flex-col gap-14">
      <section className="relative pt-2 text-center">
        <p className="eyebrow animate-fade-up">Hola, {profile?.firstName}</p>
        <h1 className="mt-4 font-serif text-[clamp(3.2rem,13vw,6.5rem)] leading-[0.95] animate-fade-up [animation-delay:80ms]">
          Nagore <span className="italic text-terracotta">&amp;</span> Markel
        </h1>
        <p className="mx-auto mt-5 max-w-md text-lg text-muted animate-fade-up [animation-delay:160ms]">
          Hoy no queremos que nos lo contéis después: queremos guardarlo todo, contigo dentro.
        </p>
        <div className="mt-8 flex justify-center gap-2 sm:gap-4" aria-hidden={!photos.length}>
          {[0, 1, 2].map((i) => (
            <Polaroid key={i} index={i} photo={photos[i]} />
          ))}
        </div>
      </section>

      <FloralDivider />

      <section className="flex flex-col gap-4">
        <Link
          href="/album"
          className="group card relative overflow-hidden p-6 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-8 animate-fade-up"
        >
          <Sprig className="absolute -right-4 -top-4 h-32 w-32 rotate-12 text-sage/20" />
          <div className="flex items-center gap-3 text-sage-dark">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-light">
              <CameraIcon className="h-5 w-5" />
            </span>
            <span className="eyebrow">Lo más importante</span>
          </div>
          <h2 className="mt-4 font-serif text-4xl">El álbum compartido</h2>
          <p className="mt-2 max-w-lg text-muted">
            Sube las fotos de hoy y rescata tus recuerdos con los novios. Entre todos haremos el álbum más bonito
            (y más sincero) de la historia.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="btn-accent">
              Abrir el álbum <ChevronIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
            <span className="text-sm text-muted">
              Has compartido {stats.photoCount} de {settings.maxPhotosPerGuest} fotos
            </span>
          </div>
        </Link>

        <div className="grid gap-4 sm:grid-cols-3">
          {SECTIONS.map(({ href, icon: Icon, title, text, tint }, i) => (
            <Link
              key={href}
              href={href}
              className="group card flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:shadow-lift animate-fade-up"
              style={{ animationDelay: `${100 + i * 80}ms` }}
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-full ${tint}`}>
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="font-serif text-2xl">{title}</h3>
              <p className="text-sm text-muted">{text}</p>
              <span className="mt-auto flex items-center gap-1 text-sm font-medium text-sage-dark">
                Entrar <ChevronIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card bg-ivory/80 p-6 text-center sm:p-8">
        <h2 className="font-serif text-3xl">¿Cómo va esto?</h2>
        <ol className="mx-auto mt-5 grid max-w-3xl gap-5 text-left sm:grid-cols-3">
          {[
            ["Comparte", "Sube fotos de hoy o de antes, con un comentario si te apetece."],
            ["Cuenta", "Escribe una anécdota con los novios y vota tus favoritas."],
            ["Compite", "Juega al quiz y presume (con moderación) de resultado."],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="font-serif text-3xl leading-none text-terracotta">{i + 1}</span>
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
