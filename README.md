# Sasaoupa

Sasaoupa est un journal de muscu entre amis. Crée un groupe, invite tes amis et déclare ta journée. Le calendrier du groupe couvre toute l’année, avec un détail par case au survol, au clavier ou au toucher. Le filtre par muscle encadre chaque séance avec les couleurs des muscles sélectionnés qu’elle comprend.

Sur mobile, utilise le bouton « Agrandir le calendrier » pour consulter le calendrier en plein écran, en portrait ou en paysage. Les filtres et la position dans le calendrier sont conservés à la fermeture.

## Démarrer en local

Prérequis : Node.js 24 et une base PostgreSQL. Une base Neon convient aussi au développement.

1. Exécute `npm ci`.
2. Copie `.env.example` dans `.env.local`. Renseigne `DATABASE_URL` et garde `BETTER_AUTH_URL=http://localhost:3000`.
3. Génère une valeur pour `BETTER_AUTH_SECRET` avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
4. Si tu utilises Docker, démarre PostgreSQL comme indiqué ci-dessous. Exécute ensuite `npm run db:setup`, puis `npm run dev`. Ouvre [localhost:3000](http://localhost:3000).

### PostgreSQL local avec Docker

Avec Docker Desktop démarré, ajoute `SASA_DB_PASSWORD` dans `.env.local`. Génère sa valeur avec la même commande que pour `BETTER_AUTH_SECRET`, en l’exécutant une seconde fois. Règle ensuite `DATABASE_URL` sur `postgresql://sasaoupa:MOT_DE_PASSE@127.0.0.1:5433/sasaoupa` en remplaçant `MOT_DE_PASSE` par la valeur de `SASA_DB_PASSWORD`.

Depuis la racine du dépôt, lance PostgreSQL. La commande attend que la base soit prête.

```powershell
docker compose --env-file .env.local up --wait db
```

Le conteneur démarre avec une base vide au premier lancement. `docker compose --env-file .env.local stop db` arrête PostgreSQL et conserve tes données dans un volume Docker.

### Autres installations locales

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

### Activer la connexion avec Google

Crée un client OAuth de type **Application Web** dans [Google Auth Platform](https://console.cloud.google.com/auth/clients). Ajoute `https://sasa-club.vercel.app/api/auth/callback/google` aux URI de redirection autorisés pour la production et `http://localhost:3000/api/auth/callback/google` pour le développement local. Utilise le domaine et le port exacts de `BETTER_AUTH_URL`.

Renseigne `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans les variables serveur de Vercel, puis redéploie. Pour tester en local, ajoute-les dans `.env.local`. Si l’écran de consentement Google est en mode test, ajoute les adresses des testeurs dans Google Auth Platform.

Les nouveaux membres peuvent créer leur compte avec Google. Pour garder leur compte et leurs groupes, les membres déjà inscrits par e-mail se connectent d’abord avec leur mot de passe, puis associent dans **Mon profil** un compte Google avec la même adresse.

### Confirmation par e-mail (facultative)

L’inscription par adresse et mot de passe fonctionne directement tant que le service d’envoi est désactivé.

Vérifie un domaine expéditeur dans [Resend](https://resend.com/domains). Ajoute `RESEND_API_KEY` et `AUTH_EMAIL_FROM` dans les variables serveur de Vercel, puis redéploie. Par exemple, utilise `Sasaoupa <compte@ton-domaine.be>` comme expéditeur. En local, ajoute ces variables dans `.env.local` pour activer le même parcours.

Le lien est valable une heure. Lors de leur prochaine connexion par mot de passe, les membres dont l’adresse reste à vérifier peuvent demander un nouveau lien.

## PWA et notifications

- Sur iPhone, ouvre Sasaoupa dans Safari, touche **Partager**, puis **Sur l’écran d’accueil**. Ouvre l’app depuis son icône. Sur Android, utilise **Installer l’application** dans le menu du navigateur.
- Dans **Mon profil**, active les notifications sur chaque appareil souhaité. La déconnexion retire l’abonnement de cet appareil. Sur la page **Gérer le groupe**, le propriétaire peut envoyer un message aux membres abonnés.
- Le rappel est envoyé entre 19 h et 22 h, heure de Bruxelles, été comme hiver. Il concerne les personnes qui ont activé les notifications et dont la journée reste à déclarer.

Pour activer l’envoi en production, lance `npm run db:setup` sur Neon et ajoute ces variables dans Vercel :

- `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`, générées ensemble une seule fois avec `npx web-push generate-vapid-keys`. Garde la même paire lors des déploiements suivants.
- `VAPID_SUBJECT`, un contact au format `mailto:adresse@example.com`.
- `CRON_SECRET`, une valeur aléatoire générée comme `BETTER_AUTH_SECRET`.

Vercel Schedules enregistre la planification de `vercel.json` au déploiement. Les tentatives sont programmées à 19 h, 20 h et 21 h, avec un rappel au plus par appareil et par jour. Pour lancer le workflow manuel **Rappel Sasaoupa** dans le même créneau, configure `SASAOUPA_URL` avec l’URL de production et le même `CRON_SECRET` dans les réglages GitHub Actions.

## Règles

- **Démarrer une séance détaillée** ouvre un brouillon privé sauvegardé sur l’appareil. Sélectionne les muscles ou Cardio, choisis les exercices et saisis les séries. Tu peux reprendre les exercices de la dernière séance détaillée qui correspond exactement à la sélection. Le chrono et le repos fonctionnent avec des horodatages pour reprendre après le verrouillage du téléphone.
- **Valider la séance** marque la journée comme faite. Depuis une case du calendrier, les membres d’un groupe en commun peuvent ouvrir le détail et le comparer à une autre séance accessible. Déploie après avoir exécuté `npm run db:setup` pour ajouter le détail aux déclarations existantes.
- Le catalogue est filtrable par muscle et par matériel, notamment par banc, machine, poulie, poids libres et poids du corps. Les étoiles enregistrent tes favoris sur ton compte. Le filtre **Favoris uniquement** affiche tes exercices favoris disponibles pour la séance. Exécute `npm run db:setup` avant de déployer le catalogue avec les favoris. Exercise data by [RepDB (repdb.co)](https://repdb.co). Les cartes musculaires et les cinq variantes historiques absentes de RepDB ont des dessins originaux pour Sasaoupa.
- Si ta recherche ne donne aucun résultat, **Créer mon exercice** enregistre un exercice dans ton catalogue personnel. Il reste visible uniquement sur ton compte, y compris dans le détail et la comparaison de tes séances.

- Chaque compte a une déclaration par jour, visible dans ses groupes. Pour corriger les sept jours précédents, clique sur ta case dans le calendrier. Les jours suivent le fuseau de Bruxelles.
- Une journée passée sans déclaration compte comme un dodge depuis l’inscription, ou depuis l’arrivée pour les statistiques du groupe. La bordure blanche marque cette arrivée.
- Une séance faite demande au moins un muscle. Une séance manquée demande une raison. « Lendemain de soirée », « Déplacement » et « Blessure/douleur » sont excusés. Chaque déclaration accepte un commentaire facultatif visible dans l’historique.
- Une séance faite ou un jour de repos affiche la modale « Tié le boss ». Une séance faite déclenche aussi des confettis et un son de réussite. Une séance manquée affiche un message adapté à la raison choisie. Pour les absences non excusées, l’alerte Sasa joue un extrait de dix secondes de [Sirène civile, de Joseph Sardin (CC0)](https://lasonotheque.org/signal-national-alerte-s3259.html) et indique qui te dépasse au classement si tu recules. Les absences excusées affichent une fenêtre neutre et silencieuse.
- Le classement mensuel affiche les membres par nombre croissant de dodges, puis par nombre décroissant de séances effectuées. Le classement des séries compare les séances faites depuis le dernier dodge. Les dernières égalités sont départagées par nom.
- La bannière du groupe affiche l’illustration SASA aux membres de la moitié basse du classement mensuel qui ont au moins deux dodges sur les 14 derniers jours, aujourd’hui compris. La place centrale d’un groupe impair conserve l’illustration habituelle, comme les groupes sans classement mensuel.
- Tous les membres peuvent générer un lien d’invitation réutilisable pendant sept jours. Le propriétaire peut renommer le groupe et exclure un membre, qui devra recevoir un nouveau lien pour le rejoindre. Les adresses e-mail restent privées.
- Clique sur un membre dans le calendrier ou le classement pour ouvrir son profil global. Sélectionne un groupe en commun pour limiter ses statistiques à la période depuis son arrivée. Les absences excusées et les repos préservent la série.
- Le menu « Mon profil » affiche ta photo dans la bannière, permet de modifier ton pseudo ou ta photo et présente tes statistiques par groupe. Le bouton « Retour » rouvre la page précédente. La photo est recadrée en miniature JPEG et affichée aux membres de tes groupes.
- L’inscription utilise une adresse e-mail et un mot de passe de 8 caractères minimum à confirmer, ou un compte Google si cette connexion est activée. Un bouton œil permet d’afficher ou de masquer chaque saisie.

La commande `npm run db:setup` copie les anciennes déclarations dans `user_checkins` sans effacer `checkins`. Si plusieurs groupes ont une déclaration pour le même jour, la séance effectuée prime, puis le repos, l’absence excusée et le dodge. Les dates d’arrivée non enregistrées sont estimées à partir de la première déclaration dans le groupe ou de la date de migration si aucune trace ne subsiste. Lance la migration avant le déploiement.

## Vérifier

- `npm run typecheck` vérifie les types TypeScript en mode strict.
- `npm test` vérifie la validation des déclarations et le décompte mensuel des jours manqués.
- `npm run build` compile la version de production.
- Pour le parcours navigateur, configure une base PostgreSQL de test initialisée dans `.env.local` et indique un port local libre dans `BETTER_AUTH_URL`. Après `npm run build`, installe Chromium avec `npx playwright install chromium`, puis exécute `npm run test:e2e`. Avec Edge installé, définis `PLAYWRIGHT_CHANNEL=msedge` pour l’utiliser.
