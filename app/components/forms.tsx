"use client";

import { Icon } from "./ui-icon";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { checkinAction, createClubAction, inviteAction, joinAction, removeClubMemberAction, renameClubAction } from "../actions";
import type { ActionState, CheckinNotice, CheckinState } from "../actions";
import { isReasonId, muscles, reasons } from "../../lib/activity.ts";
import type { Checkin, Member } from "../../lib/activity.ts";
import { workoutEditorPath } from "../../lib/workout.ts";
import { CheckinEffects, playCheckinSound, prepareCheckinSound, stopCheckinSound } from "./checkin-effects";
import { Collapsible } from "./collapsible";
import type { PreparedCheckinSound } from "./checkin-effects";

type InviteState = { error: string } | { url: string; token: string } | null;

function Feedback({ state }: { state: ActionState }) {
  if (state?.error) return <p className="error" role="alert">{state.error}</p>;
  if (state?.saved) return <p className="success" role="status">Journée enregistrée.</p>;
}

export function ClubForm() {
  const [state, action, pending] = useActionState(createClubAction, null);
  return <form action={action}>
    <label>Nom du groupe<input name="name" maxLength={48} required placeholder="Les haltères du lundi" /></label>
    <Feedback state={state} />
    <button className="button primary" disabled={pending}>Créer le groupe</button>
  </form>;
}

export function JoinForm({ token }: { token?: string }) {
  const [state, action, pending] = useActionState(joinAction, null);
  return <form action={action}>
    {token ? <input type="hidden" name="token" value={token} /> :
      <label>Code d’invitation<input name="token" required maxLength={40} autoComplete="off" /></label>}
    <Feedback state={state} />
    <button className="button primary" disabled={pending}>Rejoindre le groupe</button>
  </form>;
}

export function InviteForm({ clubId }: { clubId: string }) {
  const [state, action, pending] = useActionState(async (): Promise<InviteState> => {
    const result = await inviteAction(clubId);
    return "token" in result ? {
      token: result.token,
      url: window.location.origin + "/invitation/" + result.token,
    } : result;
  }, null);
  const [copied, setCopied] = useState("");

  return <Collapsible className="invite" summaryClassName="button secondary" summary={<><Icon name="plus" /> Inviter</>}>
    <div className="panel invite-popover">
      <h2>Inviter un ami</h2>
      <p>Partage ce lien avec plusieurs amis. Il expire après 7 jours.</p>
      <form action={action}>
        <button className={`button ${state && "url" in state ? "tertiary" : "primary"}`} disabled={pending}>Générer un lien</button>
      </form>
      <Feedback state={state && "error" in state ? state : null} />
      {state && "url" in state && <div className="invite-output">
        <label>Lien d’invitation<input readOnly value={state.url} onFocus={(event) => event.target.select()} /></label>
        <label>Code d’invitation<input readOnly value={state.token} onFocus={(event) => event.target.select()} /></label>
        <button type="button" className="button primary" onClick={async () => {
          try {
            await navigator.clipboard.writeText(state.url);
            setCopied(state.url);
          } catch {
            setCopied("");
          }
        }}>{copied === state.url ? "Lien copié" : "Copier le lien"}</button>
      </div>}
    </div>
  </Collapsible>;
}

export function ManageClubForm({ clubId, name, members }: { clubId: string; name: string; members: Member[] }) {
  const [rename, renameAction, renaming] = useActionState(renameClubAction.bind(null, clubId), null);
  const [remove, removeAction, removing] = useActionState(removeClubMemberAction.bind(null, clubId), null);
  return <div className="dashboard-grid">
    <section className="panel">
      <h2>Nom du groupe</h2>
      <form action={renameAction}>
        <label>Nouveau nom du groupe<input name="name" defaultValue={name} maxLength={48} required /></label>
        <button className="button primary" disabled={renaming}>Renommer le groupe</button>
        {rename?.error && <p className="error" role="alert">{rename.error}</p>}
        {rename?.saved && <p className="success" role="status">Groupe renommé.</p>}
      </form>
    </section>
    <section className="panel">
      <h2>Exclusion</h2>
      {members.length > 0 && <form action={removeAction}>
        <label>Membre à exclure<select name="member" defaultValue="" required>
          <option value="">Choisir un membre</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
        </select></label>
        <button className="button secondary danger" disabled={removing}>Exclure du groupe</button>
      </form>}
      {members.length === 0 && <p className="ranking-metric">Aucun autre membre dans ce groupe.</p>}
      {remove?.error && <p className="error" role="alert">{remove.error}</p>}
      {remove?.saved && <p className="success" role="status">Membre exclu.</p>}
    </section>
  </div>;
}

export function CheckinForm({ clubId, day, entry, onDismiss }: {
  clubId: string | null; day: string; entry?: Checkin; onDismiss?: () => void;
}) {
  const [answer, setAnswer] = useState(entry ? entry.status === "done" ? "yes" : "no" : "");
  const [rest, setRest] = useState(entry?.status === "rest" ? "yes" : entry?.status === "missed" ? "no" : "");
  const previousReason = Object.entries(reasons).find(([, option]) => option.label === entry?.reason && option.excused === entry.excused)?.[0];
  const [reason, setReason] = useState(previousReason ?? (entry?.reason ? "autre" : ""));
  const [selected, setSelected] = useState(entry?.muscles ?? []);
  const [detail, setDetail] = useState(previousReason ? "" : entry?.reason ?? "");
  const sound = useRef<PreparedCheckinSound | null>(null);
  const [notice, setNotice] = useState<CheckinNotice | null>(null);
  const [state, action, pending] = useActionState(async (previous: CheckinState, data: FormData) => {
    const preparedSound = sound.current;
    let confirmed = false;
    try {
      const result = await checkinAction(clubId, day, previous, data);
      if (result?.notice) {
        confirmed = true;
        setNotice(result.notice);
        if (result.notice.kind === "done" || result.notice.kind === "missed") {
          void playCheckinSound(preparedSound, result.notice.kind);
        }
      }
      return result;
    } finally {
      if (!confirmed) stopCheckinSound(preparedSound);
    }
  }, null);
  const status = answer === "yes" ? "done" : answer === "no" && rest ? rest === "yes" ? "rest" : "missed" : "";

  useEffect(() => () => stopCheckinSound(sound.current), []);

  return <section className="panel checkin" id={onDismiss ? undefined : "declaration"} tabIndex={-1}>
    {!onDismiss && <div className="section-title"><span className="section-icon"><Icon name="check" /></span><h2>Ma journée</h2></div>}
    <form action={action} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      setNotice(null);
      stopCheckinSound(sound.current);
      const playsSound = status === "done" || (status === "missed" && isReasonId(reason) && !reasons[reason].excused);
      sound.current = playsSound ? prepareCheckinSound(status) : null;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <input type="hidden" name="status" value={status} />
      <fieldset className="checkin-question">
        <legend>{onDismiss ? "Séance faite ce jour-là ?" : "Séance faite aujourd’hui ?"}</legend>
        <div className="checkin-options checkin-verdict">{[["yes", "Oui"], ["no", "Non"]].map(([value, label]) => <label
          key={value} data-tone={value === "yes" ? "done" : "missed"}>
          <Icon name={value === "yes" ? "check" : "close"} />
          <span>{label}</span>
          <input type="radio" name="answer" checked={answer === value} onChange={() => setAnswer(value)} />
        </label>)}</div>
      </fieldset>
      {answer === "no" && <fieldset className="checkin-step">
        <legend>C’était un jour de repos ?</legend>
        <div className="checkin-options">{[["yes", "Oui, repos"], ["no", "Non, séance manquée"]].map(([value, label]) => <label
          key={value} data-tone={value === "yes" ? "rest" : "missed"}>
          <span>{label}</span>
          <input type="radio" name="rest" checked={rest === value} onChange={() => setRest(value)} />
        </label>)}</div>
      </fieldset>}
      {status === "done" && <fieldset className="checkin-step">
        <legend>Muscles travaillés</legend>
        <div className="choices checkin-muscles">{Object.entries(muscles).map(([id, label]) => <label key={id}>
          <input type="checkbox" name="muscle" value={id} checked={selected.includes(id)} onChange={(event) => {
            setSelected(event.target.checked ? [...selected, id] : selected.filter((item) => item !== id));
          }} />{label}
        </label>)}</div>
      </fieldset>}
      {status === "missed" && <div className="checkin-reason">
        <label>Pourquoi la séance a-t-elle été manquée ?
          <select name="reason" value={reason} onChange={(event) => setReason(event.target.value)} required>
            <option value="">Choisir une raison</option>
            {Object.entries(reasons).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
          </select>
        </label>
        {reason === "autre" && <label>Précision (facultative)<input name="detail" value={detail}
          onChange={(event) => setDetail(event.target.value)} maxLength={200} /></label>}
      </div>}
      <label>Commentaire (facultatif)<textarea name="comment" rows={2} maxLength={500} defaultValue={entry?.comment ?? ""} /></label>
      <Feedback state={state} />
      <div className="checkin-actions">
        <button className="button primary" disabled={pending || !status || (status === "done" && !selected.length) || (status === "missed" && !reason)}>
          <Icon name="check" />{entry ? "Mettre à jour" : "Enregistrer"}
        </button>
        {(!onDismiss || status === "done") && <Link className="button secondary"
          href={workoutEditorPath(day, status === "done" ? selected : [])}>
          {entry?.detailed ? "Modifier ma séance détaillée" : status === "done" ? "Détailler ma séance" : "Démarrer une séance détaillée"}
          <Icon name="upRight" />
        </Link>}
      </div>
    </form>
    {notice && <CheckinEffects notice={notice} dismiss={() => {
      stopCheckinSound(sound.current);
      sound.current = null;
      setNotice(null);
      onDismiss?.();
    }} />}
  </section>;
}
