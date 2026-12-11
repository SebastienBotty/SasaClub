import { Header } from "./components/account";
import { ReturnLink } from "./components/return-navigation";

export default function NotFound() {
  return <><Header /><main className="shell"><section className="panel">
    <h1>Page introuvable</h1>
    <p>Vérifie le lien ou retourne à tes groupes.</p>
    <ReturnLink className="button primary" href="/">Retour à l’accueil</ReturnLink>
  </section></main></>;
}
