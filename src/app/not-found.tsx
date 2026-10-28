import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="font-serif text-5xl">Esta mesa no existe</h1>
      <p className="text-muted">Puede que te hayas perdido entre el cóctel y el baile. Volvamos al inicio.</p>
      <Link href="/" className="btn-primary mt-2">
        Volver al inicio
      </Link>
    </div>
  );
}
