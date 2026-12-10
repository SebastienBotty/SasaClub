import { isMuscleId, isReasonId, reasons } from "./activity.ts";
import type { CheckinStatus } from "./activity.ts";

export type CheckinInput = {
  muscles: string[];
  reason: string | null;
  points: number;
  comment?: string;
} & ({ status: Exclude<CheckinStatus, "missed"> } | { status: "missed"; reasonId: keyof typeof reasons });

export function parseCheckin(form: FormData): CheckinInput | null {
  const status = form.get("status");
  const comment = form.get("comment");
  if (comment !== null && (typeof comment !== "string" || comment.length > 500)) return null;
  const note = typeof comment === "string" && comment.trim() ? { comment: comment.trim() } : {};
  if (status === "done") {
    const selection = [...new Set(form.getAll("muscle"))];
    if (!selection.length || !selection.every(isMuscleId)) return null;
    return { status, muscles: selection, reason: null, points: 0, ...note };
  }
  if (status === "rest") return { status, muscles: [], reason: null, points: 0, ...note };
  if (status !== "missed") return null;

  const id = form.get("reason");
  const detail = form.get("detail");
  if (!isReasonId(id)) return null;
  const option = reasons[id];
  if (id === "autre" && detail !== null && (typeof detail !== "string" || detail.length > 200)) return null;
  const reason = (id === "autre" && typeof detail === "string" && detail.trim()) || option.label;
  return { status, muscles: [], reason, reasonId: id, points: option.excused ? 0 : -1, ...note };
}
