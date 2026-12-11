"use client";

import { useState } from "react";
import { muscles } from "../../lib/activity.ts";
import { equipmentFilters } from "../../lib/workout.ts";
import type { CatalogExercise } from "../../lib/workout.ts";
import { createPersonalExerciseAction } from "../actions";

export function PersonalExerciseForm({ name, muscle, equipment, onCreated }: {
  name: string; muscle?: string; equipment: string; onCreated: (exercise: CatalogExercise) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function create(form: FormData) {
    setPending(true);
    setError("");
    try {
      const result = await createPersonalExerciseAction(form);
      if (result.exercise) onCreated(result.exercise);
      else setError(result.error);
    } catch {
      setError("Impossible de créer cet exercice. Réessaie.");
    } finally { setPending(false); }
  }

  return <form className="workout-entry-link" onSubmit={(event) => {
    event.preventDefault();
    if (!pending) void create(new FormData(event.currentTarget));
  }}>
    <p className="empty-ranking">Cet exercice ne sera visible que par toi.</p>
    <fieldset className="workout-catalog-filters" disabled={pending}>
      <label>Nom de ton exercice<input autoFocus name="name" defaultValue={name.trim().slice(0, 80)} maxLength={80} required /></label>
      <label>Muscle principal<select name="muscle" defaultValue={muscle ?? ""} required>
        <option value="">Choisir</option>
        {Object.entries(muscles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Matériel de ton exercice<select name="equipment" defaultValue={equipment} required>
        <option value="">Choisir</option>
        {Object.entries(equipmentFilters).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer dans mon catalogue"}</button>
  </form>;
}
