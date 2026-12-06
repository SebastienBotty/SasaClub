"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "../lib/auth.ts";
import { createClub, createInvite, isClubId, isInvite, joinClub, saveCheckin } from "../lib/clubs.ts";
import { dayKey, memberProfilePath, reasons } from "../lib/activity.ts";
import type { RankDrop } from "../lib/rank-change.ts";
import { parseCheckin } from "../lib/scoring.ts";

export type ActionState = { error?: string; saved?: boolean } | null;
export type CheckinNotice = { kind: "done" }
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
  if (!token) return { error: "Seul le propriétaire peut inviter des membres." };
  return { token };
}

export async function joinAction(_state: ActionState, form: FormData): Promise<ActionState> {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour rejoindre ce groupe." };
  const value = form.get("token");
  const token = typeof value === "string" ? value.trim() : null;
  if (!isInvite(token)) return { error: "Ce code d’invitation est invalide." };
  const id = await joinClub(user, token);
  if (!id) return { error: "Cette invitation a expiré ou a déjà été utilisée." };
  redirect("/g/" + id);
}

export async function checkinAction(clubId: unknown, _state: CheckinState, form: FormData): Promise<CheckinState> {
  const user = await userId();
  if (!user) return { error: "Reconnecte-toi pour enregistrer ta journée." };
  const entry = parseCheckin(form);
  if (!isClubId(clubId) || !entry) return { error: "Vérifie le statut, les muscles ou la raison." };
  const saved = await saveCheckin(user, clubId, dayKey(), entry);
  if (!saved) return { error: "Tu dois faire partie du groupe pour déclarer ta journée." };
  revalidatePath("/g/" + clubId);
  revalidatePath(memberProfilePath(clubId, user));
  if (entry.status === "done") return { saved: true, notice: { kind: "done" } };
  if (entry.status === "missed") {
    const { message, excused } = reasons[entry.reasonId];
    return { saved: true, notice: excused ? { kind: "excused", message } : { kind: "missed", message, rankDrop: saved.rankDrop } };
  }
  return { saved: true };
}
