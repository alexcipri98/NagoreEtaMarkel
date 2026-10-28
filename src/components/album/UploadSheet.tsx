"use client";

import { useEffect, useRef, useState } from "react";
import { friendlyError, repository } from "@/lib/data";
import { compressImage } from "@/lib/image/compress";
import { PHOTO_CATEGORIES, type PhotoCategory } from "@/lib/types";
import { LIMITS, validateCaption, validateImageFile } from "@/lib/validation";
import { useApp } from "../providers/AppProvider";
import { Modal, Spinner } from "../ui/Feedback";
import { CheckIcon, CloseIcon, ImageIcon, RetryIcon } from "../ui/Icons";

type ItemStatus = "waiting" | "compressing" | "uploading" | "done" | "error";

interface UploadItem {
  key: string;
  file: File;
  preview: string;
  status: ItemStatus;
  progress: number;
  error?: string;
  finalBytes?: number;
}

function formatKb(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export function UploadSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, stats, toast, mode } = useApp();
  const [category, setCategory] = useState<PhotoCategory>("boda");
  const [caption, setCaption] = useState("");
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const pendingCount = items.filter((i) => i.status !== "done").length;
  const remaining = Math.max(0, settings.maxPhotosPerGuest - stats.photoCount - pendingCount);
  const captionError = validateCaption(caption);

  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  function update(key: string, patch: Partial<UploadItem>) {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function addFiles(files: FileList | null) {
    if (!files) return;
    const rejected: string[] = [];
    const accepted: UploadItem[] = [];
    const room = Math.min(remaining, LIMITS.maxFilesPerBatch - pendingCount);
    for (const file of Array.from(files)) {
      const error = validateImageFile(file);
      if (error) {
        rejected.push(`${file.name}: ${error}`);
        continue;
      }
      if (accepted.length >= room) {
        rejected.push(
          remaining <= accepted.length
            ? `Solo puedes subir ${settings.maxPhotosPerGuest} fotos en total.`
            : `Sube como máximo ${LIMITS.maxFilesPerBatch} fotos a la vez.`,
        );
        break;
      }
      accepted.push({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        preview: URL.createObjectURL(file),
        status: "waiting",
        progress: 0,
      });
    }
    setItems((list) => [...list, ...accepted]);
    setNotice(rejected.length ? [...new Set(rejected)].join(" ") : null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeItem(key: string) {
    setItems((list) => {
      const item = list.find((i) => i.key === key);
      if (item) URL.revokeObjectURL(item.preview);
      return list.filter((i) => i.key !== key);
    });
  }

  async function processItem(item: UploadItem) {
    try {
      update(item.key, { status: "compressing", progress: 0, error: undefined });
      const compressed = await compressImage(item.file);
      update(item.key, { status: "uploading", finalBytes: compressed.blob.size });
      await repository.uploadPhoto({ ...compressed, category, caption: caption.trim() }, (progress) =>
        update(item.key, { progress }),
      );
      update(item.key, { status: "done", progress: 1 });
      return true;
    } catch (error) {
      update(item.key, { status: "error", error: friendlyError(error) });
      return false;
    }
  }

  async function startUpload(only?: UploadItem) {
    if (captionError) return;
    setRunning(true);
    const queue = only ? [only] : itemsRef.current.filter((i) => i.status === "waiting" || i.status === "error");
    let ok = 0;
    for (const item of queue) if (await processItem(item)) ok++;
    setRunning(false);
    if (ok) toast(ok === 1 ? "¡Foto añadida al álbum!" : `¡${ok} fotos añadidas al álbum!`);
  }

  function close() {
    if (running) return;
    items.forEach((i) => URL.revokeObjectURL(i.preview));
    setItems([]);
    setNotice(null);
    setCaption("");
    onClose();
  }

  const failed = items.filter((i) => i.status === "error").length;
  const waiting = items.filter((i) => i.status === "waiting").length;
  const allDone = items.length > 0 && items.every((i) => i.status === "done");

  return (
    <Modal open={open} onClose={close} title="Compartir fotos" wide locked={running}>
      <div className="flex flex-col gap-5">
        {mode === "demo" && (
          <p className="rounded-2xl bg-gold/10 px-4 py-3 text-sm text-ink/80">
            <strong>Modo demostración:</strong> las fotos se comprimen en tu dispositivo para que veas el proceso, pero{" "}
            <strong>no se suben a ningún servidor</strong> y desaparecerán al recargar.
          </p>
        )}

        <fieldset disabled={running} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">¿Qué tipo de fotos son?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PHOTO_CATEGORIES.map((c) => (
              <label
                key={c.id}
                className={`flex cursor-pointer flex-col rounded-2xl border px-4 py-3 transition ${
                  category === c.id ? "border-sage-dark bg-sage-light/60" : "border-sand bg-paper hover:border-sage"
                }`}
              >
                <input type="radio" name="category" value={c.id} checked={category === c.id} onChange={() => setCategory(c.id)} className="sr-only" />
                <span className="font-medium">{c.label}</span>
                <span className="text-xs text-muted">{c.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">
            Comentario <span className="font-normal text-muted">(opcional, se aplica a todas)</span>
          </span>
          <textarea
            className="field min-h-20 resize-none"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={LIMITS.captionMaxLength + 20}
            placeholder="Ej.: El momento exacto en que empezó el baile"
            disabled={running}
          />
          <span className={`text-right text-xs ${captionError ? "text-clay" : "text-muted"}`}>
            {caption.trim().length}/{LIMITS.captionMaxLength}
          </span>
        </label>

        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            multiple
            className="sr-only"
            id="photo-input"
            onChange={(e) => addFiles(e.target.files)}
            disabled={running || remaining === 0}
          />
          <label
            htmlFor="photo-input"
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-sage/50 bg-sage-light/20 px-4 py-6 text-center transition hover:bg-sage-light/40 ${
              running || remaining === 0 ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <ImageIcon className="h-8 w-8 text-sage-dark" />
            <span className="font-medium">Elegir fotos de la galería o hacer una</span>
            <span className="text-xs text-muted">
              JPG, PNG, WebP o HEIC · máx. {Math.round(LIMITS.maxOriginalBytes / 1024 / 1024)} MB por foto · te quedan {remaining}
            </span>
          </label>
          {notice && (
            <p role="alert" className="mt-2 rounded-2xl bg-blush/30 px-4 py-2 text-sm">
              {notice}
            </p>
          )}
        </div>

        {items.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {items.map((item) => (
              <li key={item.key} className="relative overflow-hidden rounded-2xl bg-ivory">
                <img src={item.preview} alt="" className="aspect-square w-full object-cover" />
                <div
                  className={`absolute inset-0 flex flex-col items-center justify-center gap-1 text-paper transition ${
                    item.status === "waiting" ? "bg-transparent" : "bg-ink/45"
                  }`}
                >
                  {item.status === "compressing" && (
                    <>
                      <Spinner className="h-5 w-5" />
                      <span className="text-[11px]">Optimizando…</span>
                    </>
                  )}
                  {item.status === "uploading" && <span className="text-sm font-semibold">{Math.round(item.progress * 100)}%</span>}
                  {item.status === "done" && <CheckIcon className="h-7 w-7" />}
                  {item.status === "error" && (
                    <button
                      onClick={() => startUpload(item)}
                      disabled={running}
                      className="flex flex-col items-center gap-1 px-1 text-center text-[11px]"
                      title={item.error}
                    >
                      <RetryIcon className="h-6 w-6" />
                      Reintentar
                    </button>
                  )}
                </div>
                {(item.status === "uploading" || item.status === "done") && (
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-paper/40">
                    <div className="h-full bg-sage transition-all" style={{ width: `${item.progress * 100}%` }} />
                  </div>
                )}
                {(item.status === "waiting" || item.status === "error") && !running && (
                  <button
                    onClick={() => removeItem(item.key)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-paper/90 p-1 text-ink shadow"
                    aria-label="Quitar foto"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                )}
                {item.finalBytes && item.status !== "error" && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-paper/90 px-1.5 text-[10px] text-ink">
                    {formatKb(item.file.size)} → {formatKb(item.finalBytes)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        {failed > 0 && !running && (
          <div role="alert" className="rounded-2xl bg-blush/30 px-4 py-3 text-sm">
            {failed === 1 ? "Una foto no se ha podido subir" : `${failed} fotos no se han podido subir`}:{" "}
            {items.find((i) => i.status === "error")?.error}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-ghost" onClick={close} disabled={running}>
            {allDone ? "Cerrar" : "Cancelar"}
          </button>
          {!allDone && (
            <button className="btn-accent" onClick={() => startUpload()} disabled={running || !(waiting + failed) || !!captionError}>
              {running && <Spinner className="h-4 w-4" />}
              {running ? "Subiendo…" : failed && !waiting ? "Reintentar fallidas" : `Subir ${waiting + failed || ""} ${waiting + failed === 1 ? "foto" : "fotos"}`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
