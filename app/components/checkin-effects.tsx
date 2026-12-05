"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { CheckinNotice } from "../actions";

const alertSound = "/audios/sasa-alert.wav";
const confettiColors = ["#ff8248", "#78e1b4", "#f5ce61", "#f3ead4"];

export type PreparedAlarm = { context: AudioContext; buffer: Promise<AudioBuffer | null> };

export function prepareCheckinAlarm(): PreparedAlarm | null {
  if (typeof AudioContext === "undefined") return null;
  try {
    const context = new AudioContext();
    // Unlock audio during the submit gesture, then wait for the confirmed save before playing.
    const buffer = Promise.all([
      context.resume(),
      fetch(alertSound).then((response) => {
        if (!response.ok) throw new Error("Audio indisponible.");
        return response.arrayBuffer();
      }).then((data) => context.decodeAudioData(data)),
    ]).then(([, decoded]) => decoded).catch(() => null);
    return { context, buffer };
  } catch {
    return null;
  }
}

export function stopCheckinAlarm(alarm: PreparedAlarm | null) {
  if (alarm && alarm.context.state !== "closed") void alarm.context.close().catch(() => {});
}

export function CheckinEffects({ notice, alarm, dismiss }: {
  notice: CheckinNotice;
  alarm: PreparedAlarm | null;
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
  return <MissedDialog notice={notice} alarm={alarm} dismiss={dismiss} />;
}

function MissedDialog({ notice, alarm, dismiss }: {
  notice: Extract<CheckinNotice, { kind: "missed" }>;
  alarm: PreparedAlarm | null;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    let active = true;
    let source: AudioBufferSourceNode | undefined;
    if (alarm) void alarm.buffer.then((buffer) => {
      if (!active || !buffer || alarm.context.state !== "running") return;
      source = alarm.context.createBufferSource();
      const gain = alarm.context.createGain();
      gain.gain.value = .45;
      source.buffer = buffer;
      source.connect(gain).connect(alarm.context.destination);
      source.start(0, 0, 10);
    }).catch(() => {});
    return () => {
      active = false;
      source?.disconnect();
    };
  }, [alarm]);

  const { rankDrop } = notice;
  const place = (rank: number) => rank === 1 ? "1ʳᵉ" : `${rank}ᵉ`;
  return <dialog className="panel checkin-alert" ref={dialog} onClose={dismiss} role="alertdialog"
    aria-labelledby="checkin-alert-title" aria-describedby="checkin-alert-description">
    <h2 id="checkin-alert-title">TU ES UNE SASA</h2>
    <p id="checkin-alert-description">{rankDrop
      ? <>Tu passes de la {place(rankDrop.previousPlace)} à la {place(rankDrop.place)} place {notice.period === "month" ? "du mois" : "de la semaine"}, derrière <strong>{rankDrop.behind}</strong>.</>
      : "Séance manquée enregistrée."}</p>
    <button className="button secondary" onClick={() => dialog.current?.close()}>Fermer</button>
  </dialog>;
}
