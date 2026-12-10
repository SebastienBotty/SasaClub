# Sasaoupa

Sasaoupa est un journal de muscu entre amis. Crée un groupe, invite tes amis et déclare ta journée. Le calendrier du groupe couvre toute l’année, avec un détail par case au survol, au clavier ou au toucher. Le filtre par muscle encadre chaque séance avec les couleurs des muscles sélectionnés qu’elle comprend.

Sur mobile, utilise le bouton « Agrandir le calendrier » pour consulter le calendrier en plein écran, en portrait ou en paysage. Les filtres et la position dans le calendrier sont conservés à la fermeture.

## Démarrer en local

Prérequis : Node.js 24 et une base PostgreSQL. Une base Neon convient aussi au développement.

1. Exécute `npm ci`.
2. Copie `.env.example` dans `.env.local`. Renseigne `DATABASE_URL` et garde `BETTER_AUTH_URL=http://localhost:3000`.
3. Génère une valeur pour `BETTER_AUTH_SECRET` avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
4. Exécute `npm run db:setup`, puis `npm run dev`. Ouvre [localhost:3000](http://localhost:3000).

Si l’accueil affiche « Configuration des comptes requise », complète les variables indiquées puis redémarre Next.js. Pour PostgreSQL avec authentification par mot de passe, `DATABASE_URL` doit contenir l’utilisateur et son mot de passe PostgreSQL. Dans cette URL, encode les caractères réservés du mot de passe, par exemple `@` en `%40`.

Si une instance locale dédiée a été initialisée dans ton profil Windows, tu peux la relancer après un redémarrage avec PowerShell :

```powershell
pg_ctl -D "$env:LOCALAPPDATA/SasaClub/postgres" -l "$env:LOCALAPPDATA/SasaClub/postgres.log" -w start
npm run dev
```

## Déployer sur Vercel

1. Importe le dépôt dans Vercel comme projet Next.js.
2. Configure PostgreSQL pour la production. Neon peut fournir `DATABASE_URL` depuis [l’intégration Vercel](https://vercel.com/marketplace/neon).
3. Ajoute `BETTER_AUTH_SECRET` et `BETTER_AUTH_URL` aux variables d’environnement de production. Utilise un secret propre à la production et l’URL HTTPS publique exacte du projet.
4. Initialise ou mets à jour le schéma avec `npm run db:setup` dans un environnement contenant ces trois variables de production, puis déploie. Pour tester une Preview, donne-lui sa propre base, son secret et son URL.

## Règles

- Chaque membre peut déclarer une fois par jour dans chaque groupe et mettre sa déclaration à jour le même jour. Les jours suivent le fuseau de Bruxelles.
- Une séance faite demande au moins un muscle. Une séance manquée demande une raison. « Lendemain de soirée » et « Déplacement » sont des absences excusées affichées en jaune.
- Une séance faite ou un jour de repos affiche la modale « Tié le boss ». Une séance faite déclenche aussi des confettis et un son de réussite. Une séance manquée affiche un message adapté à la raison choisie. Pour les absences non excusées, l’alerte Sasa joue un extrait de dix secondes de [Sirène civile, de Joseph Sardin (CC0)](https://lasonotheque.org/signal-national-alerte-s3259.html) et indique qui te dépasse au classement si tu recules. Les absences excusées affichent une fenêtre neutre et silencieuse.
- Le classement mensuel affiche les membres du groupe par nombre croissant de dodges. La plus grosse Sasa est le membre qui en a le plus ce mois-ci. Le classement des séries compare le nombre de séances faites depuis le dernier dodge de chacun. Les égalités sont départagées par nom.
- La bannière du groupe affiche l’illustration SASA aux membres de la moitié basse du classement mensuel qui ont au moins deux dodges sur les 14 derniers jours, aujourd’hui compris. La place centrale d’un groupe impair conserve l’illustration habituelle, comme les groupes sans classement mensuel.
- Le propriétaire génère des liens valables sept jours et utilisables une fois. Le calendrier, les muscles et les raisons sont visibles par les membres du groupe. Les adresses e-mail restent privées.
- Clique sur un membre dans le calendrier ou le classement pour ouvrir son profil dans le groupe. Il affiche son historique annuel, ses séances faites et manquées, ses jours de repos, son activité sur 30 jours et le nombre de séances pour chaque muscle. La série actuelle compte les séances faites depuis le dernier dodge. Les absences excusées et les repos préservent la série.
- Le menu « Mon profil » affiche ta photo dans la bannière, permet de modifier ton pseudo ou ta photo et présente tes statistiques par groupe. Le bouton « Retour » rouvre la page précédente. La photo est recadrée en miniature JPEG et affichée aux membres de tes groupes.
- L’inscription utilise l’e-mail et un mot de passe de 8 caractères minimum à confirmer. Un bouton œil permet d’afficher ou de masquer chaque saisie. Cette version ne configure aucun envoi d’e-mails, y compris pour la vérification d’adresse et le rétablissement de compte.

Les muscles sont stockés sous forme d’identifiants stables dans `checkins.muscles`. Pour compter les séances par muscle, déroule le tableau avec `unnest(muscles)` et filtre par groupe, membre et période.

## Vérifier

- `npm run typecheck` vérifie les types TypeScript en mode strict.
- `npm test` vérifie la validation des déclarations et le décompte mensuel des jours manqués.
- `npm run build` compile la version de production.
- Pour le parcours navigateur, configure une base PostgreSQL de test initialisée dans `.env.local` et indique un port local libre dans `BETTER_AUTH_URL`. Après `npm run build`, installe Chromium avec `npx playwright install chromium`, puis exécute `npm run test:e2e`. Avec Edge installé, définis `PLAYWRIGHT_CHANNEL=msedge` pour l’utiliser.
