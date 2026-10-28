"use client";

import { useState, type FormEvent } from "react";
import { friendlyError } from "@/lib/data";
import type { GuestProfile } from "@/lib/types";
import { LIMITS, validateGuest } from "@/lib/validation";
import { Spinner } from "../ui/Feedback";

export function ProfileForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: GuestProfile | null;
  submitLabel: string;
  onSubmit: (profile: GuestProfile) => Promise<void>;
}) {
  const [firstName, setFirstName] = useState(initial?.firstName ?? "");
  const [lastName, setLastName] = useState(initial?.lastName ?? "");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = validateGuest(firstName, lastName);
  const invalid = Boolean(errors.firstName || errors.lastName);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ firstName, lastName });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Nombre</span>
        <input
          className="field"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          placeholder="Laura"
          autoComplete="given-name"
          maxLength={LIMITS.nameMaxLength}
          aria-invalid={touched && !!errors.firstName}
          enterKeyHint="next"
        />
        {touched && errors.firstName && <span className="text-sm text-clay">{errors.firstName}</span>}
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Apellidos</span>
        <input
          className="field"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          placeholder="García Martín"
          autoComplete="family-name"
          maxLength={LIMITS.nameMaxLength}
          aria-invalid={touched && !!errors.lastName}
          enterKeyHint="go"
        />
        {touched && errors.lastName && <span className="text-sm text-clay">{errors.lastName}</span>}
      </label>
      {error && (
        <p role="alert" className="rounded-2xl bg-blush/30 px-4 py-3 text-sm">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary mt-2 w-full" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? "Un segundo…" : submitLabel}
      </button>
    </form>
  );
}
