"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { CheckinNotice } from "../actions";
import { ModalClose } from "./modal-close";

const checkinSounds = { missed: "/audios/sasa-alert.wav", done: "/audios/updatepelgo-success-221935.mp3" };
type SoundKind = keyof typeof checkinSounds;
const confettiColors = ["#ff8248", "#78e1b4", "#f5ce61", "#f3ead4"];

export type PreparedCheckinSound = { context: AudioContext; buffer: Promise<AudioBuffer | null> };

export function prepareCheckinSound(kind: SoundKind): PreparedCheckinSound | null {
  if (typeof AudioContext === "undefined") return null;
  try {
    const context = new AudioContext();
    // Unlock audio during the submit gesture, then wait for the confirmed save before playing.
    const buffer = Promise.all([
      context.resume(),
      fetch(checkinSounds[kind]).then((response) => {
        if (!response.ok) throw new Error("Audio indisponible.");
        return response.arrayBuffer();
      }).then((data) => context.decodeAudioData(data)),
    ]).then(([, decoded]) => decoded).catch(() => null);
    return { context, buffer };
  } catch {
    return null;
  }
}

export function stopCheckinSound(sound: PreparedCheckinSound | null) {
  if (sound && sound.context.state !== "closed") void sound.context.close().catch(() => {});
}

export async function playCheckinSound(sound: PreparedCheckinSound | null, kind: SoundKind) {
  if (!sound) return;
  try {
    const buffer = await sound.buffer;
    if (!buffer || sound.context.state !== "running") {
      stopCheckinSound(sound);
      return;
    }
    const source = sound.context.createBufferSource();
    const gain = sound.context.createGain();
    gain.gain.value = .45;
    source.buffer = buffer;
    source.connect(gain).connect(sound.context.destination);
    source.onended = () => stopCheckinSound(sound);
    source.start(0, 0, kind === "missed" ? 10 : buffer.duration);
  } catch {
    stopCheckinSound(sound);
  }
}

export function CheckinEffects({ notice, dismiss }: {
  notice: CheckinNotice;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const alert = notice.kind === "missed";
  const congratulates = notice.kind === "done" || notice.kind === "rest";
  const variant = alert ? " checkin-alert" : congratulates ? " checkin-celebration" : "";
  const title = { done: "Séance terminée !", rest: "Repos bien mérité !", excused: "Séance manquée excusée", missed: "TU ES UNE SASA" }[notice.kind];
  const message = notice.kind === "done" ? "Bien joué, ta séance est enregistrée."
    : notice.kind === "rest" ? "Bien joué, le repos fait partie de l’entraînement." : notice.message;
  const rankDrop = notice.kind === "missed" ? notice.rankDrop : null;
  const place = (rank: number) => rank === 1 ? "1ʳᵉ" : `${rank}ᵉ`;
  return <dialog className={`panel checkin-dialog${variant}`} ref={dialog} onClose={dismiss} role={alert ? "alertdialog" : "dialog"}
    aria-labelledby="checkin-dialog-title" aria-describedby={rankDrop ? "checkin-dialog-message checkin-rank-drop" : "checkin-dialog-message"}>
    <ModalClose onClose={() => dialog.current?.close()} />
    {notice.kind === "done" && <div className="checkin-confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => <span key={index} style={{
        left: `${(index * 37 + 3) % 100}%`,
        backgroundColor: confettiColors[index % confettiColors.length],
        animationDelay: `${index % 7 * 78}ms`,
        "--drift": `${(index % 2 ? 1 : -1) * (18 + index * 3)}px`,
      } as CSSProperties} />)}
    </div>}
    <h2 id="checkin-dialog-title">{title}</h2>
    {alert && <img className="checkin-dialog-art" src="/arcade-sasa-point.webp" width={640} height={448}
      alt="Le personnage SASA pointe du doigt vers toi." />}
    {congratulates && <img className="checkin-dialog-art" src="/arcade-boss.webp" width={640} height={448}
      alt="Tié le boss ! Le personnage sourit et lève le pouce." />}
    <p id="checkin-dialog-message">{message}</p>
    {rankDrop && <p id="checkin-rank-drop">Tu passes de la {place(rankDrop.previousPlace)} à la {place(rankDrop.place)} place du mois, derrière <strong>{rankDrop.behind}</strong>.</p>}
  </dialog>;
}
