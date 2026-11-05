"use client";

import { useState, type FormEvent } from "react";
import { friendlyError } from "@/lib/data";
import { GUEST_RELATIONS, type GuestProfile, type GuestRelation } from "@/lib/types";
import { isGuestRelation, LIMITS, validateGuest } from "@/lib/validation";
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
  const [relation, setRelation] = useState<GuestRelation | null>(isGuestRelation(initial?.relation) ? initial.relation : null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = validateGuest(firstName, lastName);
  const invalid = Boolean(errors.firstName || errors.lastName || !relation);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid || !relation) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ firstName, lastName, relation });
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
      <fieldset className="flex flex-col gap-1.5" aria-invalid={touched && !relation}>
        <legend className="text-sm font-medium">Relación con los novios</legend>
        <p className="text-xs text-muted">(por favor, te pedimos que respondas con sinceridad)</p>
        <div className="mt-1.5 flex flex-col gap-2">
          {GUEST_RELATIONS.map(({ id, label }) => (
            <label
              key={id}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-2 text-sm transition ${
                relation === id ? "border-sage-dark bg-sage-light text-sage-dark" : "border-sand bg-paper hover:border-sage"
              }`}
            >
              <input
                type="radio"
                name="relation"
                value={id}
                checked={relation === id}
                onChange={() => setRelation(id)}
                className="h-4 w-4 accent-[var(--color-sage-dark)]"
              />
              {label}
            </label>
          ))}
        </div>
        {touched && !relation && <span className="text-sm text-clay">Elige una opción.</span>}
      </fieldset>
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
