"use client";

import { useCallback, useEffect, useState } from "react";
import { friendlyError, repository } from "@/lib/data";
import { PHOTO_CATEGORIES, type Photo, type PhotoCategory } from "@/lib/types";
import { useApp } from "../providers/AppProvider";
import { ConfirmDialog, DemoTag, EmptyState, ErrorNotice, PageHeader, Skeleton, timeAgo } from "../ui/Feedback";
import { ChevronIcon, CloseIcon, PlusIcon, TrashIcon } from "../ui/Icons";
import { UploadSheet } from "./UploadSheet";

const PAGE = 24;
type Filter = PhotoCategory | "todas" | "mias";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "todas", label: "Todas" },
  ...PHOTO_CATEGORIES.map((c) => ({ id: c.id as Filter, label: c.id === "boda" ? "La boda" : "Recuerdos" })),
  { id: "mias", label: "Mías" },
];

function PhotoTile({ photo, onOpen, index }: { photo: Photo; onOpen: () => void; index: number }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <button
      onClick={onOpen}
      className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-2xl bg-ivory text-left shadow-card animate-fade-up focus-visible:ring-4 focus-visible:ring-sage-light"
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
    >
      <div style={{ aspectRatio: `${photo.width} / ${photo.height}` }} className={loaded ? "" : "animate-pulse bg-sand/50"}>
        <img
          src={photo.thumbUrl}
          alt={photo.caption || `Foto de ${photo.authorName}`}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`h-full w-full object-cover transition duration-700 group-hover:scale-[1.03] ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-3 pb-2 pt-8 text-paper">
        <p className="truncate text-xs font-medium">{photo.authorName}</p>
      </div>
      {photo.demo && (
        <span className="absolute left-2 top-2">
          <DemoTag label={photo.demo === "local" ? "Solo en tu móvil" : "Ejemplo"} />
        </span>
      )}
    </button>
  );
}

function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
  onDelete,
  uid,
}: {
  photos: Photo[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  onDelete: (photo: Photo) => void;
  uid: string | null;
}) {
  const photo = photos[index];
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, photos.length, onClose, onIndex]);

  if (!photo) return null;
  const loaded = loadedId === photo.id;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      className="fixed inset-0 z-[60] flex flex-col bg-ink/95 text-paper animate-fade-in"
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (dx < -50 && index < photos.length - 1) onIndex(index + 1);
        if (dx > 50 && index > 0) onIndex(index - 1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-2">
        <span className="text-sm text-paper/70">
          {index + 1} / {photos.length}
        </span>
        <div className="flex items-center gap-1">
          {photo.authorId === uid && (
            <button onClick={() => onDelete(photo)} className="rounded-full p-3 hover:bg-paper/10" aria-label="Borrar mi foto">
              <TrashIcon className="h-5 w-5" />
            </button>
          )}
          <button onClick={onClose} className="rounded-full p-3 hover:bg-paper/10" aria-label="Cerrar">
            <CloseIcon className="h-6 w-6" />
          </button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        {!loaded && <div className="absolute h-10 w-10 animate-spin rounded-full border-2 border-paper/60 border-t-transparent" />}
        <img
          key={photo.id}
          src={photo.fullUrl}
          alt={photo.caption || `Foto de ${photo.authorName}`}
          onLoad={() => setLoadedId(photo.id)}
          className={`max-h-full max-w-full rounded-lg object-contain transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
        {index > 0 && (
          <button
            onClick={() => onIndex(index - 1)}
            className="absolute left-2 hidden rounded-full bg-paper/10 p-3 hover:bg-paper/20 sm:block"
            aria-label="Anterior"
          >
            <ChevronIcon className="h-6 w-6 rotate-180" />
          </button>
        )}
        {index < photos.length - 1 && (
          <button
            onClick={() => onIndex(index + 1)}
            className="absolute right-2 hidden rounded-full bg-paper/10 p-3 hover:bg-paper/20 sm:block"
            aria-label="Siguiente"
          >
            <ChevronIcon className="h-6 w-6" />
          </button>
        )}
      </div>
      <div className="mx-auto w-full max-w-2xl px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <p className="font-serif text-xl">{photo.authorName}</p>
        {photo.caption && <p className="mt-1 text-paper/85">{photo.caption}</p>}
        <p className="mt-1 text-xs text-paper/60">
          {PHOTO_CATEGORIES.find((c) => c.id === photo.category)?.label} · {photo.demo === "sample" ? "foto de ejemplo" : timeAgo(photo.createdAt)}
        </p>
      </div>
    </div>
  );
}

export function AlbumView() {
  const { uid, mode, capabilities, settings, toast } = useApp();
  const [filter, setFilter] = useState<Filter>("todas");
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [cursor, setCursor] = useState<unknown>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState<Photo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const query = { category: filter === "mias" ? ("todas" as const) : filter, mine: filter === "mias", pageSize: PAGE };

  useEffect(() => {
    if (!uid) return;
    let active = true;
    repository
      .listPhotos({ category: filter === "mias" ? "todas" : filter, mine: filter === "mias", pageSize: PAGE }, uid, { fresh: refresh > 0 })
      .then(
        (page) => {
          if (!active) return;
          setPhotos(page.photos);
          setCursor(page.cursor);
          setHasMore(page.hasMore);
          setError(null);
        },
        (e) => active && setError(friendlyError(e)),
      );
    return () => {
      active = false;
    };
  }, [uid, filter, refresh]);

  async function loadMore() {
    if (!uid || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await repository.listPhotos(query, uid, { cursor });
      setPhotos((list) => [...(list ?? []), ...page.photos.filter((p) => !list?.some((x) => x.id === p.id))]);
      setCursor(page.cursor);
      setHasMore(page.hasMore);
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setLoadingMore(false);
    }
  }

  function reload() {
    setError(null);
    setRefresh((r) => r + 1);
  }

  const canUpload = mode === "demo" || capabilities.uploads;
  const closeLightbox = useCallback(() => setOpenIndex(null), []);

  function changeFilter(f: Filter) {
    setFilter(f);
    setPhotos(null);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await repository.deletePhoto(toDelete.id);
      setPhotos((list) => list?.filter((p) => p.id !== toDelete.id) ?? null);
      toast("Foto borrada del álbum.");
      setToDelete(null);
      setOpenIndex(null);
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setDeleting(false);
    }
  }

  function openUploader() {
    if (!canUpload) {
      toast("Las subidas todavía no están activadas. ¡Muy pronto!", "info");
      return;
    }
    if (!settings.uploadsOpen) {
      toast("Las subidas están cerradas en este momento.", "info");
      return;
    }
    setUploading(true);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Álbum compartido"
        title="Lo que vimos (y lo que recordamos)"
        text="Las fotos de hoy y los recuerdos de siempre, todos en el mismo sitio."
      >
        <div className="mt-6 hidden sm:block">
          <button className="btn-accent" onClick={openUploader}>
            <PlusIcon className="h-5 w-5" /> Compartir fotos
          </button>
        </div>
      </PageHeader>

      {mode === "live" && !capabilities.uploads && (
        <p className="mb-6 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
          Las subidas de fotos aún no están activadas en el servidor. La galería funciona, pero todavía no se pueden añadir fotos.
        </p>
      )}

      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Filtrar fotos">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => changeFilter(f.id)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm transition ${
              filter === f.id ? "border-sage-dark bg-sage-dark text-paper" : "border-sand bg-paper/70 text-muted hover:text-ink"
            }`}
          >
            {f.label}
          </button>
        ))}
        <button onClick={reload} className="ml-auto min-h-10 shrink-0 rounded-full px-3 text-sm text-sage-dark underline underline-offset-4">
          Actualizar
        </button>
      </div>

      {error ? (
        <ErrorNotice message={error} onRetry={reload} />
      ) : photos === null ? (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {[220, 160, 260, 190, 240, 170, 210, 180].map((h, i) => (
            <div key={i} style={{ height: h }} className="mb-3 break-inside-avoid">
              <Skeleton className="h-full w-full" />
            </div>
          ))}
        </div>
      ) : photos.length === 0 ? (
        <EmptyState
          title={filter === "mias" ? "Aún no has subido ninguna foto" : "El álbum está esperando su primera foto"}
          text="Sé quien inaugure el álbum. Prometemos que la primera foto siempre trae suerte."
          action={
            <button className="btn-accent" onClick={openUploader}>
              <PlusIcon className="h-5 w-5" /> Compartir fotos
            </button>
          }
        />
      ) : (
        <>
          <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
            {photos.map((photo, i) => (
              <PhotoTile key={photo.id} photo={photo} index={i} onOpen={() => setOpenIndex(i)} />
            ))}
          </div>
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <button className="btn-ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? "Cargando…" : "Ver más fotos"}
              </button>
            </div>
          )}
        </>
      )}

      <button
        onClick={openUploader}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-terracotta px-5 font-medium text-paper shadow-lift transition active:scale-95 sm:hidden"
        aria-label="Compartir fotos"
      >
        <PlusIcon className="h-6 w-6" /> Subir
      </button>

      <UploadSheet
        open={uploading}
        onClose={() => {
          setUploading(false);
          reload();
        }}
      />
      {openIndex !== null && photos && (
        <Lightbox photos={photos} index={openIndex} onIndex={setOpenIndex} onClose={closeLightbox} onDelete={setToDelete} uid={uid} />
      )}
      <ConfirmDialog
        open={!!toDelete}
        title="¿Borrar esta foto?"
        text="Se eliminará del álbum para todos. Esta acción no se puede deshacer."
        confirmLabel="Sí, borrar"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        busy={deleting}
      />
    </div>
  );
}
