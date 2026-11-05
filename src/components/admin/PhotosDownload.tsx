"use client";

import { useRef, useState } from "react";
import { zipSync } from "fflate";
import { friendlyError } from "@/lib/data";
import { api } from "@/lib/data/firebase-repository";
import { entryPath, extForContentType, planBatches, zipName, type ExportPhoto } from "@/lib/photo-download";
import { useApp } from "../providers/AppProvider";

const CONCURRENCY = 6;

interface Progress {
  phase: "manifest" | "downloading" | "zipping";
  done: number;
  total: number;
  zipIndex: number;
  zipCount: number;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function PhotosDownload() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [failed, setFailed] = useState<ExportPhoto[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const indexRef = useRef(new Map<string, number>());

  async function downloadBatch(batch: ExportPhoto[], zipIndex: number, zipCount: number, state: { done: number; total: number }) {
    const files: Record<string, Uint8Array> = {};
    const failures: ExportPhoto[] = [];
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, batch.length) }, async () => {
        while (cursor < batch.length) {
          const photo = batch[cursor++];
          abortRef.current?.signal.throwIfAborted();
          try {
            const res = await fetch(photo.url, { signal: abortRef.current?.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            const ext = extForContentType(blob.type || res.headers.get("content-type") || "");
            files[entryPath(photo, indexRef.current.get(photo.id) ?? 0, ext)] = new Uint8Array(await blob.arrayBuffer());
          } catch (error) {
            if (abortRef.current?.signal.aborted) throw error;
            failures.push(photo);
          }
          state.done += 1;
          setProgress({ phase: "downloading", done: state.done, total: state.total, zipIndex, zipCount });
        }
      }),
    );
    if (!Object.keys(files).length) return failures;
    setProgress({ phase: "zipping", done: state.done, total: state.total, zipIndex, zipCount });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const zipped = zipSync(files, { level: 0 });
    saveBlob(new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" }), zipName(zipIndex, zipCount));
    return failures;
  }

  async function start(list?: ExportPhoto[]) {
    abortRef.current = new AbortController();
    setBusy(true);
    setSummary(null);
    setFailed([]);
    try {
      let photos = list;
      if (!photos) {
        setProgress({ phase: "manifest", done: 0, total: 0, zipIndex: 0, zipCount: 0 });
        const res = await api<{ photos: ExportPhoto[] }>("/api/admin/photos/export");
        photos = res.photos;
        indexRef.current = new Map(photos.map((p, i) => [p.id, i + 1]));
        if (!photos.length) {
          setSummary("No hay fotos que descargar.");
          return;
        }
      }
      const batches = planBatches(photos);
      const state = { done: 0, total: photos.length };
      const failures: ExportPhoto[] = [];
      for (let i = 0; i < batches.length; i++) {
        failures.push(...(await downloadBatch(batches[i], i + 1, batches.length, state)));
      }
      setFailed(failures);
      const zipWord = batches.length === 1 ? "archivo ZIP" : "archivos ZIP";
      setSummary(
        failures.length
          ? `Se han descargado ${photos.length - failures.length} de ${photos.length} fotos. ${failures.length} han fallado.`
          : `Descarga completa: ${photos.length} ${photos.length === 1 ? "foto" : "fotos"} en ${batches.length} ${zipWord}.`,
      );
    } catch (error) {
      if (abortRef.current?.signal.aborted || (error as Error).name === "AbortError") {
        setSummary("Descarga cancelada. Los archivos ZIP ya guardados siguen siendo válidos.");
      } else {
        toast(friendlyError(error), "error");
      }
    } finally {
      setBusy(false);
      setProgress(null);
      abortRef.current = null;
    }
  }

  return (
    <div className="card mb-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-medium">Copia de seguridad del álbum</h3>
          <p className="text-sm text-muted">Descarga todas las fotos originales en archivos ZIP, incluidas las ocultas. Mejor desde un ordenador.</p>
        </div>
        {busy ? (
          <button className="btn-ghost min-h-10 px-4 text-sm text-clay" onClick={() => abortRef.current?.abort()}>
            Cancelar
          </button>
        ) : (
          <button className="btn-primary" onClick={() => start()}>
            Descargar todas las imágenes
          </button>
        )}
      </div>
      {progress && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-sand">
            <div
              className="h-full bg-sage-dark transition-all"
              style={{ width: `${progress.total ? Math.min(100, (progress.done / progress.total) * 100) : 0}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-muted">
            {progress.phase === "manifest" && "Preparando la lista de fotos…"}
            {progress.phase === "downloading" &&
              `Descargando ${progress.done} de ${progress.total} fotos · ZIP ${progress.zipIndex} de ${progress.zipCount}`}
            {progress.phase === "zipping" && `Creando el ZIP ${progress.zipIndex} de ${progress.zipCount}…`}
          </p>
        </div>
      )}
      {summary && <p className="mt-3 text-sm">{summary}</p>}
      {failed.length > 0 && !busy && (
        <button className="btn-ghost mt-2 min-h-10 px-4 text-sm" onClick={() => start(failed)}>
          Reintentar {failed.length} {failed.length === 1 ? "foto fallida" : "fotos fallidas"}
        </button>
      )}
    </div>
  );
}
