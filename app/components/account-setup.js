import { missingAuthVariables } from "../../lib/auth.mjs";

export function AccountSetup() {
  return <section className="panel account" id="compte">
    <h2>Configuration des comptes requise</h2>
    <p>Variables manquantes : <code>{missingAuthVariables.join(", ")}</code>.</p>
    <p>En local, configure <code>.env.local</code>, initialise PostgreSQL avec <code>npm run db:setup</code>, puis redémarre Next.js.</p>
  </section>;
}
