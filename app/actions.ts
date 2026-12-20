"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "../lib/auth.ts";
import { createClub, createInvite, isClubId, isInvite, joinClub, removeClubMember, renameClub, saveCheckin } from "../lib/clubs.ts";
import { canEditDay, dayKey, reasons } from "../lib/activity.ts";
import type { RankDrop } from "../lib/rank-change.ts";
import { parseCheckin } from "../lib/scoring.ts";
import { deletePushDevice, notifyClub, pushPublicKey, savePushDevice } from "../lib/push.ts";
import { parsePushSubscription, pushEndpoint } from "../lib/push-subscription.ts";
import { parseWorkout, workoutPath } from "../lib/workout.ts";
import { exerciseById } from "../lib/exercises.ts";
import { createPersonalExercise, listPersonalExercises } from "../lib/personal-exercises.ts";
import { setExerciseFavorite } from "../lib/exercise-favorites.ts";

export type ActionState = { error?: string; saved?: boolean } | null;
export type CheckinNotice = { kind: "done" }
  | { kind: "rest" }
  | { kind: "excused"; message: string }
  | { kind: "missed"; message: string; rankDrop: RankDrop | null };
export type CheckinState = (NonNullable<ActionState> & { notice?: CheckinNotice }) | null;
type InviteResult = { error: string } | { token: string };

async function userId() {
  const session = await auth?.api.getSession({ headers: await headers() });
  return session?.user.id;
}

export async function createClubAction(_state: ActionState, form: FormData): Promise<ActionState> {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour créer un groupe." };
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim() || name.trim().length > 48) {
    return { error: "Saisis un nom de 1 à 48 caractères." };
  }
  const id = await createClub(user, name.trim());
  redirect("/g/" + id);
}

export async function inviteAction(clubId: unknown): Promise<InviteResult> {
  const user = await userId();
  if (!user || !isClubId(clubId)) return { error: "Invitation indisponible." };
  const token = await createInvite(user, clubId);
  if (!token) return { error: "Tu dois faire partie du groupe pour inviter des membres." };
  return { token };
}

export async function joinAction(_state: ActionState, form: FormData): Promise<ActionState> {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour rejoindre ce groupe." };
  const value = form.get("token");
  const token = typeof value === "string" ? value.trim() : null;
  if (!isInvite(token)) return { error: "Ce code d’invitation est invalide." };
  const id = await joinClub(user, token);
  if (!id) return { error: "Cette invitation a expiré ou est invalide." };
  redirect("/g/" + id);
}

export async function renameClubAction(clubId: unknown, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await userId();
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim() || name.trim().length > 48) return { error: "Saisis un nom de 1 à 48 caractères." };
  if (!user || !isClubId(clubId) || !await renameClub(user, clubId, name.trim())) {
    return { error: "Seul le propriétaire peut renommer ce groupe." };
  }
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function removeClubMemberAction(clubId: unknown, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await userId();
  const member = form.get("member");
  if (!user || !isClubId(clubId) || typeof member !== "string" || member.length > 255
    || !await removeClubMember(user, clubId, member)) return { error: "Ce membre ne peut pas être exclu." };
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function checkinAction(clubId: unknown, day: unknown, _state: CheckinState, form: FormData): Promise<CheckinState> {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour enregistrer ta journée." };
  const entry = parseCheckin(form);
  if ((clubId !== null && !isClubId(clubId)) || !entry) return { error: "Vérifie le statut, les muscles ou la raison." };
  if (!canEditDay(day, dayKey())) return { error: "Tu peux modifier uniquement aujourd’hui et les sept jours précédents." };
  const saved = await saveCheckin(user, clubId, day, entry);
  if (!saved) return { error: "Tu dois faire partie du groupe et la date doit être postérieure ou égale à ton inscription." };
  revalidatePath("/", "layout");
  if (entry.status !== "missed") return { saved: true, notice: { kind: entry.status } };
  const { message, excused } = reasons[entry.reasonId];
  return { saved: true, notice: excused ? { kind: "excused", message } : { kind: "missed", message, rankDrop: saved.rankDrop } };
}

export async function registerPushAction(value: unknown) {
  const user = await userId();
  const device = parsePushSubscription(value);
  if (!user || !device || !pushPublicKey()) return false;
  await savePushDevice(user, device);
  return true;
}

export async function publishWorkoutAction(day: unknown, value: unknown, comment: unknown) {
  const user = await userId();
  if (!user || !canEditDay(day, dayKey())) return { error: "Cette journée ne peut plus être modifiée." };
  const catalog = new Map(exerciseById);
  for (const exercise of await listPersonalExercises(user)) catalog.set(exercise.id, exercise);
  const workout = parseWorkout(value, catalog);
  if (!workout || typeof comment !== "string" || comment.length > 500) {
    return { error: "Vérifie les exercices, les séries et les muscles sélectionnés." };
  }
  const saved = await saveCheckin(user, null, day, {
    status: "done", muscles: workout.muscles, reason: null, points: 0, comment: comment.trim(),
  }, workout);
  if (!saved) return { error: "Cette journée est antérieure à ton inscription." };
  revalidatePath("/", "layout");
  return { href: workoutPath(user, day) };
}

export async function createPersonalExerciseAction(form: FormData) {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour créer un exercice." };
  if (!(form instanceof FormData)) return { error: "Le formulaire est invalide." };
  return createPersonalExercise(user, form);
}

export async function setExerciseFavoriteAction(exercise: unknown, favorite: unknown) {
  const user = await userId();
  if (!user || typeof exercise !== "string" || typeof favorite !== "boolean") return false;
  if (favorite && !exerciseById.has(exercise) &&
      !(await listPersonalExercises(user)).some(({ id }) => id === exercise)) return false;
  await setExerciseFavorite(user, exercise, favorite);
  return true;
}

export async function unregisterPushAction(value: unknown) {
  const user = await userId();
  const endpoint = pushEndpoint(value);
  if (!user || !endpoint) return false;
  await deletePushDevice(user, endpoint);
  return true;
}

type PushResult = Awaited<ReturnType<typeof notifyClub>> | null;

export async function notifyClubAction(clubId: unknown, _state: PushResult, form: FormData): Promise<PushResult> {
  const user = await userId();
  const body = form.get("message");
  if (!user || !isClubId(clubId) || typeof body !== "string" || !body.trim() || body.trim().length > 160) {
    return { error: "Saisis un message de 1 à 160 caractères." };
  }
  return notifyClub(user, clubId, body.trim());
}
