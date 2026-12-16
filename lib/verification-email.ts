import { after } from "next/server.js";

const apiKey = process.env.RESEND_API_KEY?.trim();
const sender = process.env.AUTH_EMAIL_FROM?.trim();

export const emailVerificationEnabled = Boolean(apiKey && sender);
export const verificationLinkLifetime = 60 * 60;

export async function sendVerificationEmail({ user, url }: { user: { email: string }; url: string }) {
  async function send() {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: sender,
          to: [user.email],
          subject: "Confirme ton adresse e-mail sur Sasaoupa",
          text: `Ouvre ce lien pour confirmer ton adresse e-mail :\n\n${url}\n\nCe lien est valable une heure. Si tu n’es pas à l’origine de cette demande, ignore ce message.`,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) console.error("Envoi de la confirmation refusé par Resend", response.status);
    } catch {
      console.error("Envoi de la confirmation indisponible");
    }
  }

  // Keep the provider request alive on Vercel without exposing its timing to the requester.
  if (process.env.VERCEL) after(send);
  else await send();
}
