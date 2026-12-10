import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CookieBanner } from "./components/cookie-banner";
import { Pwa } from "./components/pwa";

export const metadata: Metadata = {
  title: "Sasaoupa",
  description: "Le journal de muscu entre amis.",
  referrer: "no-referrer",
  icons: { apple: "/pwa-192.png" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body>{children}<CookieBanner /><Pwa /></body></html>;
}
