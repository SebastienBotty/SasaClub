"use client";

import { useEffect, useRef } from "react";

const storageKey = "sasaoupa:checkin-edit-announcement";
const startsAt = Date.parse("2026-12-10T15:07:00+01:00");
const endsAt = startsAt + 48 * 60 * 60 * 1000;

export function CheckinEditAnnouncement() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const now = Date.now();
    const element = dialog.current;
    if (!element || element.open || now < startsAt || now >= endsAt) return;

    try {
      if (localStorage.getItem(storageKey) === "seen") return;
    } catch {
      // The announcement can still open when storage is disabled.
    }

    element.showModal();
  }, []);

  function rememberDismissal() {
    try {
      localStorage.setItem(storageKey, "seen");
    } catch {
      // Closing still works when storage is disabled.
    }
  }

  return (
    <dialog
      className="panel release-dialog"
      ref={dialog}
      onClose={rememberDismissal}
      aria-labelledby="checkin-edit-announcement-title"
      aria-describedby="checkin-edit-announcement-message"
    >
      <h2 id="checkin-edit-announcement-title">Modifie tes entrées</h2>
      <p id="checkin-edit-announcement-message">
        Tu peux corriger tes entrées des <strong>7 jours précédents</strong>. Dans le calendrier, clique sur la case du jour à modifier sur ta ligne, puis enregistre.
      </p>
      <button className="button primary" type="button" onClick={() => dialog.current?.close()}>Compris</button>
    </dialog>
  );
}
