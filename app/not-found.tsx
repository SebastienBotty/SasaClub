import Link from "next/link";
import { Header } from "./components/account";

export default function NotFound() {
  return <><Header /><main className="shell"><section className="panel">
    <h1>Page introuvable</h1>
    <p>Vérifie le lien ou retourne à tes groupes.</p>
    <Link className="button primary" href="/">Retour à l’accueil</Link>
  </section></main></>;
}
