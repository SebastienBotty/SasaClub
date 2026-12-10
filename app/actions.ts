"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "../lib/auth.ts";
import { createClub, createInvite, isClubId, isInvite, joinClub, removeClubMember, renameClub, saveCheckin } from "../lib/clubs.ts";
import { canEditDay, dayKey, reasons } from "../lib/activity.ts";
import type { RankDrop } from "../lib/rank-change.ts";
import { parseCheckin } from "../lib/scoring.ts";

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
