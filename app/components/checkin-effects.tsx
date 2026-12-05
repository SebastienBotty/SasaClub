"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { CheckinNotice } from "../actions";

const checkinSounds = { missed: "/audios/sasa-alert.wav", done: "/audios/updatepelgo-success-221935.mp3" };
const confettiColors = ["#ff8248", "#78e1b4", "#f5ce61", "#f3ead4"];

export type PreparedCheckinSound = { context: AudioContext; buffer: Promise<AudioBuffer | null> };

export function prepareCheckinSound(kind: CheckinNotice["kind"]): PreparedCheckinSound | null {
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

export async function playCheckinSound(sound: PreparedCheckinSound | null, kind: CheckinNotice["kind"]) {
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
  if (notice.kind === "done") {
    return <div className="checkin-confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => <span key={index} style={{
        left: `${(index * 37 + 3) % 100}%`,
        backgroundColor: confettiColors[index % confettiColors.length],
        animationDelay: `${index % 7 * 78}ms`,
        "--drift": `${(index % 2 ? 1 : -1) * (18 + index * 3)}px`,
      } as CSSProperties} />)}
    </div>;
  }
  return <MissedDialog notice={notice} dismiss={dismiss} />;
}

function MissedDialog({ notice, dismiss }: {
  notice: Extract<CheckinNotice, { kind: "missed" }>;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const { rankDrop } = notice;
  const place = (rank: number) => rank === 1 ? "1ʳᵉ" : `${rank}ᵉ`;
  return <dialog className="panel checkin-alert" ref={dialog} onClose={dismiss} role="alertdialog"
    aria-labelledby="checkin-alert-title" aria-describedby="checkin-alert-description">
    <h2 id="checkin-alert-title">TU ES UNE SASA</h2>
    <p id="checkin-alert-description">{rankDrop
      ? <>Tu passes de la {place(rankDrop.previousPlace)} à la {place(rankDrop.place)} place du mois, derrière <strong>{rankDrop.behind}</strong>.</>
      : "Séance manquée enregistrée."}</p>
    <button className="button secondary" onClick={() => dialog.current?.close()}>Fermer</button>
  </dialog>;
}
