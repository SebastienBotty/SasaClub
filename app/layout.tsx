import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CheckinEditAnnouncement } from "./components/checkin-edit-announcement";
import { CookieBanner } from "./components/cookie-banner";

export const metadata: Metadata = {
  title: "Sasaoupa",
  description: "Le journal de muscu entre amis.",
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body>{children}<CookieBanner /><CheckinEditAnnouncement /></body></html>;
}
