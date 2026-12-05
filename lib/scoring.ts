import { isMuscleId, reasons } from "./activity.ts";
import type { CheckinStatus } from "./activity.ts";

export type CheckinInput = {
  status: CheckinStatus;
  muscles: string[];
  reason: string | null;
  points: number;
};

function isReasonId(value: unknown): value is keyof typeof reasons {
  return typeof value === "string" && Object.hasOwn(reasons, value);
}

export function parseCheckin(form: FormData): CheckinInput | null {
  const status = form.get("status");
  if (status === "done") {
    const selection = [...new Set(form.getAll("muscle"))];
    if (!selection.length || !selection.every(isMuscleId)) return null;
    return { status, muscles: selection, reason: null, points: 0 };
  }
  if (status === "rest") return { status, muscles: [], reason: null, points: 0 };
  if (status !== "missed") return null;

  const id = form.get("reason");
  const detail = form.get("detail");
  if (!isReasonId(id)) return null;
  const option = reasons[id];
  if (id === "autre" && detail !== null && (typeof detail !== "string" || detail.length > 200)) return null;
  const reason = (id === "autre" && typeof detail === "string" && detail.trim()) || option.label;
  return { status, muscles: [], reason, points: option.excused ? 0 : -1 };
}
