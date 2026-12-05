import "./globals.css";

export const metadata = {
  title: "SasaClub",
  description: "Le journal de muscu entre amis.",
  referrer: "no-referrer",
};

export default function Layout({ children }) {
  return <html lang="fr"><body>{children}</body></html>;
}
