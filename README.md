# Sasaoupa

Sasaoupa est un journal d’entraînement entre amis. Déclare ta journée, détaille tes séances et retrouve ta progression dans les calendriers et les classements de tes groupes.

## Utiliser Sasaoupa

### Compte et groupes

- Crée un compte avec un pseudo, une adresse e-mail et un mot de passe de huit caractères minimum à saisir deux fois. Les boutons œil permettent de relire chaque saisie. Google et la confirmation de l’adresse par e-mail sont disponibles selon la configuration du site.
- Dans **Mon profil**, modifie ton pseudo et ta photo. L’aperçu montre le recadrage avant l’enregistrement. Ta photo s’affiche aux membres de tes groupes et ton adresse e-mail reste privée.
- Depuis **Mes groupes**, crée un groupe ou rejoins-en un avec un lien ou un code d’invitation. Tous les membres peuvent générer une invitation réutilisable pendant sept jours. Le sélecteur du menu permet de passer d’un groupe à l’autre.
- Le propriétaire peut renommer le groupe, exclure un membre et envoyer des notifications. Une personne exclue doit recevoir une nouvelle invitation pour revenir.

### Déclarer une journée

- Dans **Ma journée**, déclare une séance faite, un jour de repos ou une séance manquée. Pour une séance faite, choisis au moins un muscle ou **Cardio**. Pour une séance manquée, indique la raison. Tu peux ajouter un commentaire visible dans l’historique.
- Une absence non excusée est un *dodge*. « Lendemain de soirée », « Déplacement » et « Blessure/douleur » comptent comme des absences excusées. Chaque journée passée sans déclaration compte comme un dodge à partir de la date d’inscription. L’application suit le fuseau de Bruxelles.
- Ta déclaration est partagée entre tes groupes. Pour corriger l’un des sept jours précédents, sélectionne ta case dans le calendrier du groupe ou de ton profil.
- Une séance faite déclenche une modale de réussite avec des confettis et un son. Le repos affiche une modale de félicitations, et une absence excusée une modale silencieuse. Un dodge déclaré affiche **TU ES UNE SASA** avec un extrait de dix secondes de [Sirène civile, de Joseph Sardin (CC0)](https://lasonotheque.org/signal-national-alerte-s3259.html). Si tu recules au classement, la modale indique derrière qui tu passes.

### Détailler et comparer des séances

- Ouvre **Démarrer une séance détaillée** depuis le groupe ou **Ma séance du jour** depuis ton profil. Le brouillon est enregistré sur l’appareil. Tu peux lancer et mettre en pause le chrono. Le chrono de séance et le compte à rebours du repos reprennent en tenant compte du temps écoulé pendant le verrouillage.
- Recherche un exercice dans le catalogue illustré et filtre par muscle, sélection de la séance ou matériel. Utilise l’étoile pour enregistrer des favoris sur ton compte et active **Favoris uniquement** pour les retrouver. Si la recherche ne donne aucun résultat, **Créer mon exercice** ajoute un exercice privé à ton catalogue.
- **Reprendre une séance similaire** récupère les exercices et les temps de repos de la dernière séance détaillée correspondant exactement aux muscles sélectionnés. Les performances de la séance précédente restent consultables pendant la saisie.
- Réorganise les cartes en glissant la poignée en haut à droite ou avec les flèches du clavier quand la poignée est sélectionnée. Saisis, modifie ou retire les séries et les intervalles. Selon l’exercice, renseigne les répétitions, la charge, la durée ou la distance. Tu peux définir le repos par défaut, le modifier pour une série et lancer son compte à rebours.
- **Valider la séance** publie le détail et marque la journée comme faite. L’icône de calepin permet de repérer une séance détaillée dans le calendrier. Les membres qui partagent un groupe avec toi peuvent consulter les exercices et les séries publiés. Tes exercices personnels restent visibles sur ton compte uniquement.
- Si tu retires un muscle depuis **Ma journée**, les exercices qui correspondent encore à ta sélection gardent leurs séries et leurs temps de repos.
- Le détail d’une de tes séances affiche l’écart entre ta meilleure série et celle de ta dernière séance sur le même exercice. **Comparer la séance** affiche deux séances détaillées accessibles côte à côte, dans l’ordre de leurs exercices, même si les muscles travaillés diffèrent.

### Calendriers, classements et statistiques

- Le calendrier annuel affiche les séances faites en vert, les dodges en rouge, les absences excusées en jaune et les repos en gris. La bordure blanche marque l’arrivée dans le groupe. Survole une case, sélectionne-la au clavier ou touche-la pour voir son détail.
- Le filtre par muscle ou cardio met en évidence les séances correspondantes avec un contour coloré. Sur mobile, **Agrandir le calendrier** ouvre une vue plein écran en paysage avec la légende visible. La fermeture conserve les filtres et la position du calendrier.
- Le **Classement mensuel** privilégie le moins de dodges, puis le plus de séances faites. Les membres encore à égalité sont départagés par nom. **Plus grosse Sasa** met en avant la dernière personne du classement si elle a au moins un dodge. La bannière SASA apparaît si tu es dans la moitié basse du classement et que tu as au moins deux dodges sur les quatorze derniers jours, aujourd’hui compris.
- Le classement des **Séances consécutives** compte les séances faites depuis le dernier dodge. Les jours de repos et les absences excusées préservent la série.
- Clique sur un membre depuis le calendrier ou un classement pour ouvrir son profil global. Le profil affiche, depuis l’inscription, les séances faites et manquées, les repos, les séances des trente derniers jours, la série en cours, le taux de réalisation, la dernière séance et les séances par muscle. Les groupes utilisent ce même historique à partir de la date d’inscription.

### Installer l’application et activer les notifications

- Sur iPhone, ouvre Sasaoupa dans Safari, touche **Partager**, puis **Sur l’écran d’accueil**. Ouvre l’app depuis son icône. Sur Android, utilise **Installer l’application** dans le menu du navigateur.
- Active les notifications depuis **Mon profil** sur chaque appareil souhaité. La déconnexion retire l’abonnement de cet appareil. Depuis **Gérer le groupe**, le propriétaire peut envoyer un message aux membres abonnés, à raison d’un envoi par minute.
- Si ta journée reste à déclarer, tu peux recevoir au plus un rappel par jour et par appareil. L’envoi a lieu entre 19 h et 22 h, heure de Bruxelles, été comme hiver.

Le bandeau Cookies explique l’usage des cookies de session. Le bouton **Compris** mémorise sa fermeture dans le navigateur.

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

### Activer les notifications et rappels

Pour activer l’envoi en production, lance `npm run db:setup` sur Neon et ajoute ces variables dans Vercel :

- `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`, générées ensemble une seule fois avec `npx web-push generate-vapid-keys`. Garde la même paire lors des déploiements suivants.
- `VAPID_SUBJECT`, un contact au format `mailto:adresse@example.com`.
- `CRON_SECRET`, une valeur aléatoire générée comme `BETTER_AUTH_SECRET`.

Vercel Schedules enregistre la planification de `vercel.json` au déploiement. Les tentatives sont programmées à 19 h, 20 h et 21 h, avec un rappel au plus par appareil et par jour. Pour lancer le workflow manuel **Rappel Sasaoupa** dans le même créneau, configure `SASAOUPA_URL` avec l’URL de production et le même `CRON_SECRET` dans les réglages GitHub Actions.

### Mettre à jour la base

La commande `npm run db:setup` installe le schéma nécessaire aux déclarations, aux séances détaillées, aux exercices personnels, aux favoris et aux notifications. Elle copie les anciennes déclarations dans `user_checkins` et conserve la table `checkins`. Si plusieurs groupes ont une déclaration pour le même jour, la séance effectuée prime, puis le repos, l’absence excusée et le dodge. Les dates d’arrivée non enregistrées sont estimées à partir de la première déclaration dans le groupe ou de la date de migration si aucune trace ne subsiste.

## Vérifier

- `npm run typecheck` vérifie les types TypeScript en mode strict.
- `npm test` couvre les déclarations, les classements, les statistiques, les séances détaillées et les notifications. Configure `TEST_EMAIL_DATABASE_URL` vers une base de test initialisée pour exécuter aussi le test de confirmation par e-mail.
- `npm run build` compile la version de production.
- Pour le parcours navigateur, configure une base PostgreSQL de test initialisée dans `.env.local` et indique un port local libre dans `BETTER_AUTH_URL`. Après `npm run build`, installe Chromium avec `npx playwright install chromium`, puis exécute `npm run test:e2e`. Avec Edge installé, définis `PLAYWRIGHT_CHANNEL=msedge` pour l’utiliser.

## Crédits

Exercise data by [RepDB (repdb.co)](https://repdb.co). Les cartes musculaires et les cinq variantes historiques absentes de RepDB ont des dessins originaux pour Sasaoupa.
