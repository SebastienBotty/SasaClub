"use client";

import { useActionState, useEffect, useState } from "react";
import { notifyClubAction, registerPushAction, unregisterPushAction } from "../actions";

const supportsPush = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentDevice() {
  if (!supportsPush()) return null;
  const worker = await navigator.serviceWorker.getRegistration();
  return await worker?.pushManager.getSubscription() ?? null;
}

export async function disableDevicePush() {
  const subscription = await currentDevice();
  if (!subscription) return;
  const results = await Promise.allSettled([
    unregisterPushAction(subscription.endpoint), subscription.unsubscribe(),
  ]);
  if (!results.some((result) => result.status === "fulfilled" && result.value)) {
    throw new Error("Impossible de désactiver les notifications.");
  }
}

export function DeviceNotifications({ publicKey }: { publicKey?: string }) {
  const [available, setAvailable] = useState(false);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setAvailable(supportsPush());
    void currentDevice().then((device) => setActive(Boolean(device))).catch(() => {});
  }, []);

  async function toggle() {
    if (!publicKey) return;
    setPending(true);
    setError("");
    try {
      if (active) {
        await disableDevicePush();
        setActive(false);
        return;
      }
      if (await Notification.requestPermission() !== "granted") {
        setError("Autorise les notifications dans les réglages de ton navigateur.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const worker = registration.active ? registration : await navigator.serviceWorker.ready;
      const applicationServerKey = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
        (character) => character.charCodeAt(0));
      const subscription = await worker.pushManager.getSubscription()
        ?? await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      try {
        if (!await registerPushAction(subscription.toJSON())) throw new Error("Abonnement refusé");
      } catch (error) {
        await subscription.unsubscribe().catch(() => {});
        throw error;
      }
      setActive(true);
    } catch {
      setError("Impossible de modifier les notifications sur cet appareil. Réessaie.");
    } finally {
      setPending(false);
    }
  }

  return <section className="panel" id="notifications" aria-labelledby="device-notifications">
    <h2 id="device-notifications">Notifications sur cet appareil</h2>
    <p className="notification-copy">Reçois les messages de tes groupes et un rappel entre 19 h et 22 h, heure de Bruxelles, si ta journée reste à déclarer.</p>
    {!publicKey ? <p className="empty-ranking">Les notifications sont indisponibles pour le moment.</p> : available
      ? <button className={`button ${active ? "tertiary" : "secondary"}`} type="button" onClick={toggle} disabled={pending}>
          {active ? "Désactiver les notifications" : "Activer les notifications"}
        </button>
      : <p className="empty-ranking">Sur iPhone, ajoute Sasaoupa à l’écran d’accueil depuis Safari, puis ouvre l’app. Sur Android, utilise un navigateur compatible.</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}

export function ClubNotifications({ clubId, enabled }: { clubId: string; enabled: boolean }) {
  const [state, action, pending] = useActionState(notifyClubAction.bind(null, clubId), null);
  return <section className="panel" aria-labelledby="club-notifications">
    <h2 id="club-notifications">Notifier le groupe</h2>
    <p className="notification-copy">Le message s’affiche sur les appareils des membres qui ont activé les notifications.</p>
    {enabled ? <form action={action}>
      <label>Message<textarea name="message" rows={3} maxLength={160} required /></label>
      <button className="button primary" disabled={pending}>Envoyer au groupe</button>
    </form> : <p className="empty-ranking">Les notifications sont indisponibles pour le moment.</p>}
    {state?.error && <p className="error" role="alert">{state.error}</p>}
    {state?.sent !== undefined && <p className="notification-copy" role="status">
      {state.sent > 0 ? `Notification acceptée pour ${state.sent} appareil(s).` :
        state.failed ? "Aucun appareil n’a pu être notifié." : "Aucun appareil joignable dans ce groupe."}
      {!!state.failed && ` Échec pour ${state.failed} appareil(s).`}
    </p>}
  </section>;
}
