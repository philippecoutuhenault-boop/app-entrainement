# App d'entraînement

App web personnelle pour planifier les séances, mesurer la charge réelle et suivre la récupération (remplaçant de TrainingPeaks). Spécification complète : [docs/SPEC.md](docs/SPEC.md).

Stack : Next.js (App Router) + TypeScript strict, Tailwind CSS + shadcn/ui, Supabase (Postgres, Auth), Recharts, Vitest. Déploiement Vercel.

## Lancer le projet

Prérequis : Node.js 22 ou plus récent, npm.

```bash
npm install
cp .env.example .env.local   # puis remplir les valeurs Supabase et ALLOWED_EMAIL
npm run dev                  # http://localhost:3000
```

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Sert le build de production |
| `npm run lint` | ESLint |
| `npm run typecheck` | Génère les types de routes Next, puis `tsc --noEmit` |
| `npm test` | Tests Vitest |
| `npm run test:db` | Teste migrations + données initiales sur PostgreSQL local |
| `npm run db:bundle` | Génère `supabase/supabase-complet.sql` (tout en un, pour l'éditeur SQL de Supabase) |

Avant chaque commit poussé : `npm run lint`, `npm run typecheck` et `npm test` doivent passer.

## Variables d'environnement

En local : `.env.local` (ignoré par Git). En ligne : variables d'environnement Vercel (Production et Preview). Les noms sont dans `.env.example`, sans valeurs. Les secrets ne vont jamais dans le code.

| Variable | Visibilité | Usage | Requise à partir de |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | navigateur | URL du projet Supabase | 1b |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | navigateur | Clé publishable (`sb_publishable_…`), soumise à la RLS | 1b |
| `SUPABASE_SECRET_KEY` | serveur seulement | Clé secrète (`sb_secret_…`), contourne la RLS; synchro Garmin | 1b (utilisée en 1e) |
| `ALLOWED_EMAIL` | serveur seulement | Seul courriel autorisé à se connecter | 1b |
| `GARMIN_API_KEY` | serveur seulement | Clé API personnelle Garmin | 1e |
| `CRON_SECRET` | serveur seulement | Protège la route de synchro appelée par Vercel Cron | 1e |
| `ANTHROPIC_API_KEY` | serveur seulement | Bilan hebdomadaire par Claude (désactivé jusqu'à la phase 5) | P5 |

## Base de données

- Migrations : `supabase/migrations/` (une par table, plus la fonction `ajouter_seuil`), jamais de modification manuelle du schéma. Phase 1 : `thresholds`, `zones`, `races`, `activities`, `activity_streams`, `wellness_daily`. Étape 2a : `workout_templates`, `planned_workouts`. Étape 3a : `daily_metrics`. Étape 2b : colonne `activities.liaison`.
- Chaque table a une colonne `user_id` et la sécurité au niveau des lignes (RLS) : un utilisateur connecté ne voit et ne modifie que ses lignes; un visiteur non connecté n'a aucun accès.
- Données initiales : `supabase/seed.sql` (seuils et zones du test lactate d'avril 2026, zones vélo estimées, FTP, calendrier de courses). Le script prend l'unique utilisateur de `auth.users` : créer le compte dans Supabase Auth avant de l'exécuter. Il peut être rejoué sans doublons.
- Unités des zones : FC en bpm, allure en km/h (affichée en min/km), puissance en W. Une valeur est dans la zone n si elle est ≥ min(n) et < min(n + 1).

Tester en local (PostgreSQL 16) :

```bash
sudo service postgresql start
npm run test:db
```

Le test crée une base jetable, imite le minimum de Supabase (`tests/db/supabase-stub.sql`), applique migrations et données initiales deux fois, puis vérifie données, RLS et isolation entre utilisateurs (`tests/db/verifications.sql`).

Appliquer sur Supabase : `npm run db:bundle`, puis coller `supabase/supabase-complet.sql` dans l'éditeur SQL de Supabase (une seule transaction).

Base déjà installée (1b) : coller seulement les nouvelles migrations dans l'éditeur SQL, par exemple `supabase/migrations/20261128000800_ajouter_seuil.sql` (1c), puis `supabase/migrations/20261201000100_import_fit.sql` (1d : colonnes d'activité, doublons, bucket Storage `fichiers-fit`), puis `supabase/migrations/20261202000100_synchro_garmin.sql` (1e : fonctions d'import avec utilisateur explicite pour la synchro sans session), puis `supabase/migrations/20261203000100_sports_garmin.sql` (sous-sports tapis et virtuel, nom d'origine du sport Garmin ; à coller **avant** de déployer le code correspondant), puis `supabase/migrations/20261204000100_planification.sql` (2a : tables `workout_templates` et `planned_workouts`, colonne `type` des activités ; à coller **avant** de déployer le code de 2a), puis `supabase/migrations/20261205000100_charge.sql` (3a : méthode de la charge des activités, table `daily_metrics` ; à coller **avant** de déployer le code de 3a, puis cliquer « Recalculer toute la charge » dans Paramètres), puis `supabase/migrations/20261206000100_prevu_realise.sql` (2b : colonne `activities.liaison`, une activité au plus par séance, fonctions `appliquer_liaisons_auto_pour` et `lier_activite_seance` ; à coller **avant** de déployer le code de 2b).

## Paramètres : seuils et zones

- Page `/parametres` : seuils en vigueur aujourd'hui par sport (course, vélo, natation), zones FC, allure (km/h et min/km) et puissance (W et % FTP), historique du plus récent au plus ancien. Les zones FC vélo provisoires sont marquées « estimé ».
- Ajout d'un seuil daté : les zones se recalculent à partir des seuils (règles dans [docs/SPEC.md](docs/SPEC.md)), avec un aperçu dont chaque borne est ajustable avant d'enregistrer. L'enregistrement passe par la fonction SQL `ajouter_seuil` (une transaction); aucun ancien seuil n'est modifié ni supprimé. Un seuil de course vaut aussi pour le trail et la randonnée.
- `getZonesAt(sport, date, client)` (`lib/seuils/zones-a-date.ts`) : zones en vigueur à une date (AAAA-MM-JJ ou instant, converti au jour de Toronto). Sert à l'import .FIT (1d) et à la synchro Garmin (1e).
- Calculs purs et testés : `lib/metrics/zones.ts`, `lib/metrics/allure.ts`, `lib/metrics/libelles-zones.ts`.

## Connexion

- Lien magique Supabase Auth (`@supabase/ssr`), sans mot de passe. `shouldCreateUser: false` : aucun compte n'est créé à la connexion.
- Double vérification du courriel `ALLOWED_EMAIL` : avant l'envoi du lien, puis à l'arrivée (`/auth/confirm`), dans le proxy (`proxy.ts`) et dans le layout des pages protégées (`app/(app)/layout.tsx`).
- Toutes les pages sauf `/login` et `/auth/confirm` exigent d'être connecté. Le bouton « Se déconnecter » est dans l'en-tête.

Réglages Supabase (Authentication) :

1. **Sign In / Providers** : désactiver « Allow new users to sign up »; garder Email activé.
2. **Users** : « Add user » avec ton courriel (Auto Confirm).
3. **URL Configuration** : Site URL = URL de production Vercel; Redirect URLs = `https://<production>/**`, `https://*-<équipe>.vercel.app/**` (aperçus) et `http://localhost:3000/**`.
4. **Emails > Magic Link** : remplacer le lien du modèle par `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`. `RedirectTo` vaut déjà `…/auth/confirm?next=…` : le lien ramène au bon site (production, aperçu ou local) et marche même si le courriel s'ouvre dans un autre navigateur que celui de la demande.

## Import de fichiers .FIT

- Page `/import` : glisser-déposer (ordinateur) ou « Choisir des fichiers .FIT » (téléphone), plusieurs fichiers à la fois, 4 Mo au maximum chacun. Résumé par fichier : importé, doublon ou erreur.
- Lecture avec `@garmin/fitsdk` (`lib/fit/`) : durée (`total_timer_time`), temps écoulé, distance et D+ viennent du message « session », comme Garmin Connect, sans recalcul. FC moyenne et max, puissance moyenne et normalisée si présentes.
- Sports : course, trail (course + sous-sport trail), vélo route, home-trainer (vélo intérieur ou virtuel), natation (piscine ou eau libre), musculation, randonnée, autre.
- Temps en zones FC (`lib/metrics/temps-en-zones.ts`) avec les zones en vigueur à la date (`getZonesAt`) : pauses exclues, secondes sans FC comptées à part, sous Z1 compté en Z1, au-dessus de la FC max en Z5. Sans zones FC (natation), aucune zone et pas d'erreur.
- Doublon : même heure de début à 60 s près et même famille de sport (course et trail ensemble, vélo route et home-trainer ensemble). Règle en SQL (`trouver_doublon`), reprise par la synchro Garmin (1e).
- Le fichier brut va dans le bucket privé `fichiers-fit` (`<utilisateur>/<sha-256>.fit`); l'activité et ses flux compressés (`activity_streams`, gzip-JSON) sont enregistrés en une transaction (`importer_activite`).
- Pages `/activites` (liste) et `/activites/[id]` (détail et temps en zones).
- Tests : `tests/fit/` compare chaque fixture à `tests/fixtures/garmin-reference.md` (à 1 % près).

## Garmin : connexion et diagnostic (1e-1)

- Client côté serveur (`lib/garmin/`) pour l'API personnelle Garmin (`https://personal.connectapi.garmin.com`), en lecture seule.
- Jeton : `POST /personalapitoken-service/personal-api/personal-api-key/token` avec `Authorization: ApiKey <GARMIN_API_KEY>`; réponse = JWT en texte brut, valide 24 h, sans jeton de rafraîchissement. Gardé en mémoire du serveur seulement (jamais en base, en cookie ni dans le navigateur), redemandé quand il reste moins d'une heure. Les appels de données envoient `Authorization: Bearer <jeton>`.
- 401 : le client redemande un jeton et réessaie une fois; s'il est encore refusé, le message est « Clé Garmin expirée ou invalide ».
- Page `/parametres/garmin` (« Diagnostic Garmin », connexion obligatoire) : un bouton par type de données (activités des 3 derniers jours, fichier .FIT d'une activité, résumé quotidien, sommeil, VFC, Body Battery, FC au repos) et une adresse à saisie libre, limitée à l'hôte Garmin. Chaque appel montre le point d'accès, le code HTTP et la réponse brute, avec un bouton « Télécharger » (.json, ou .zip pour le .FIT). Rien n'est enregistré.
- Points d'accès (`lib/garmin/points-acces.ts`) : il n'y a pas encore de `docs/garmin-api/openapi.json`; les chemins viennent du client Python officiel de Garmin (`garmin/connect-personal-api-python`). À confirmer avec la page de diagnostic, puis copier des réponses anonymisées dans `tests/fixtures/garmin/`.
- Date d'expiration de la clé : champ dans Paramètres, enregistré dans les métadonnées du compte Supabase Auth (`garmin_cle_expiration`), donc **aucune migration SQL**. Un avertissement apparaît sur l'accueil, dans Paramètres et dans le diagnostic 7 jours avant, puis après l'expiration.
- Tests : `tests/garmin/` avec un `fetch` simulé (aucun appel réseau).

## Garmin : synchro automatique (1e-2)

- Route `/api/cron/garmin` appelée par Vercel Cron (`vercel.json`) chaque jour à 11 h UTC (6 h à Montréal l'hiver, 7 h l'été; sur le plan gratuit, Vercel peut la lancer n'importe quand dans l'heure). Exige `Authorization: Bearer <CRON_SECRET>` : sans `CRON_SECRET`, la route refuse tout.
- Bouton « Synchroniser maintenant » sur l'accueil (même synchro, connexion obligatoire).
- Activités des 3 derniers jours (`activitylist-service`) : une activité déjà synchronisée (même identifiant Garmin) n'est pas retéléchargée; sinon le .FIT est téléchargé (`download-service`, un zip qui contient le .FIT), puis importé avec le même code que l'import manuel (`lib/activites/import-commun.ts`) : même règle de doublon (début à 60 s près, même famille de sport), donc une activité déjà importée par .FIT n'est pas dupliquée. Source `garmin`, identifiant externe = identifiant d'activité Garmin.
- Santé (`wellness_daily`), une ligne par jour, mise à jour si elle existe déjà (seuls les champs reçus sont écrits) :
  - résumé quotidien (`usersummary-service`) : FC au repos, stress moyen, Body Battery max et min;
  - sommeil (`sleep-service`) : durée et score global;
  - VFC (`hrv-service`) : rMSSD moyen de la nuit (`lastNightAvg`).
- Erreur 401 : la synchro s'arrête et la page affiche « Clé Garmin expirée ou invalide ». Les autres erreurs (une activité illisible, un point d'accès en panne) sont notées sans arrêter le reste.
- La route tourne sans session : elle utilise la clé secrète Supabase (`SUPABASE_SECRET_KEY`) et le compte de `ALLOWED_EMAIL`.
- Page `/synchro` (« État de la synchro ») : dernière synchro (automatique ou manuelle), activités et journées ajoutées, erreurs, date d'expiration de la clé. Le résultat est gardé dans `app_metadata` du compte (`garmin_synchro`), modifiable seulement par le serveur : aucune nouvelle table.

## Import de l'historique Garmin (1f)

- Paramètres → carte Garmin → « Importer l'historique » : date de début au choix (par défaut : il y a 12 mois, au plus 5 ans).
- Même code que la synchro quotidienne (`synchroniserPeriode` dans `lib/garmin/synchro.ts`) : mêmes points d'accès, même règle de doublon. La liste d'activités est lue page par page (20 à la fois).
- La période est découpée en tranches de 7 jours, de la plus récente à la plus ancienne. Chaque appel travaille au plus 40 s (Vercel coupe à 60 s), puis enregistre la progression dans `app_metadata` (`garmin_import`) : **aucune migration SQL**. Une tranche interrompue est refaite sans doublon.
- Tant que la page est ouverte, elle relance l'import elle-même. On peut la fermer : « Reprendre » repart de la dernière tranche terminée, et la tâche Cron du matin avance aussi l'import après la synchro.
- Erreur 429 (trop d'appels) : pause pendant le délai demandé par Garmin (`Retry-After`, entre 1 min et 1 h; 1 min par défaut), puis reprise. Garmin injoignable : pause de 5 min. Clé refusée (401) : arrêt; on reprend une fois la clé corrigée.
- Limite de période : Garmin ne documente aucune limite. Si la liste d'activités d'une tranche est refusée (HTTP 400 ou 422), l'import s'arrête et affiche « Garmin refuse les activités avant le … ». Un refus de la santé seule est signalé sans arrêter les activités.

## Statistiques, export et accueil (1f)

- Page `/statistiques` : heures, km, D+ et temps par zone FC par semaine (12 dernières), mois (12 derniers) ou année, par sport ou au total, avec une ligne Total. Histogramme empilé du temps par zone sur les 12 dernières semaines (Recharts). Calculs purs dans `lib/metrics/statistiques.ts`. Semaines du lundi au dimanche, à l'heure de Toronto.
- Export CSV (Paramètres → « Exporter mes données ») : `/api/export/<table>` pour `activities`, `wellness_daily`, `thresholds`, `zones`, `races`. UTF-8 avec BOM, sans la colonne `user_id`, lu à travers la RLS.
- Accueil : remplacé par le tableau de bord à l'étape TB (voir plus bas).

## Planification : calendrier, séances types, éditeur (2a)

- **Thème partagé** : couleurs des zones (Z1 gris, Z2 bleu, Z3 vert, Z4 orange, Z5 rouge), des sports et des types de séance dans `app/globals.css` (`--zone-*`, `--sport-*`, `--type-competition`), mêmes valeurs dans `lib/theme/palette.ts`. Un test vérifie que les deux fichiers concordent et que chaque couleur garde un contraste d'au moins 3:1 en mode clair et sombre. Le numéro de zone et le nom du type sont toujours écrits.
- **Couleurs des sports** : Paramètres → « Couleurs des sports » (mode clair et sombre), enregistrées dans les métadonnées du compte (`couleurs_sports`), sans migration. Avertissement si une couleur devient peu lisible.
- **Tables** (`20261204000100_planification.sql`) : `workout_templates` (bibliothèque) et `planned_workouts` (séances au calendrier), avec sport, sous-sport, type, structure JSON, durée, distance et D+ prévus, notes; `activities.type` (vide par défaut, modifiable dans le détail d'une activité); clés composites (aucun lien vers les lignes d'un autre compte); supprimer un modèle garde les séances prévues.
- **Calendrier** `/calendrier?vue=semaine|mois|jour&date=AAAA-MM-JJ` : semaines du lundi au dimanche; prévu = carte claire avec contour, réalisé = carte pleine, couleur du sport, pastille du type; aucune couleur de conformité. Colonne de totaux par semaine (h:mm, km, D+, charge à partir de 3a, prévu et réalisé, par sport et au total). Glisser-déposer (dnd-kit) d'une séance vers un autre jour, ou d'une séance type du panneau latéral vers un jour. « Copier la semaine » puis « Coller ici » ajoute les copies sans rien remplacer. Sur téléphone : liste verticale par jour (vues jour et semaine); une séance se déplace en changeant sa date dans l'éditeur.
- **Éditeur** (`/calendrier/seance/…`, `/seances-types/…`) : étapes échauffement / effort / récupération / retour au calme, blocs répétés, durée ou distance, cible en zone ou plage précise (FC en bpm, allure en min/km, puissance en W). Profil en barres (hauteur = intensité, couleur = zone). Durée, distance et temps par zone estimés avec `getZonesAt` (`lib/metrics/seance-estimee.ts`) : la vitesse vient de la zone d'allure (une cible FC ou puissance en course prend la zone d'allure du même numéro); sans vitesse connue (vélo, natation, étape sans cible), la valeur reste inconnue et est marquée « ≥ ». Séance simple sans étapes permise.
- **Séances types** `/seances-types` : liste par étiquette, modifier, dupliquer, supprimer; « Enregistrer comme modèle » dans l'éditeur.
- Rien n'est généré : chaque séance est créée par Philippe. La charge prévue arrive à l'étape 3a.

## Charge (3a)

- **Formules pures** dans `lib/metrics/charge/` (testées avec les valeurs calculées à la main, ± 0,5) : TSS puissance (NP sur moyenne mobile 30 s), rTSS (vitesse normalisée / LT2), hrTSS (TRIMP de Banister seconde par seconde, 1 h à LT2 = 100), sTSS (CSS), session-RPE (k = 0,2), CTL 42 j, ATL 7 j, TSB = CTL(veille) − ATL(veille), ACWR (7 j / 28 j, alerte > 1,5), monotonie (écart-type de population; nul → « non calculable »), contrainte, découplage aérobie (hors 10 min d'échauffement, sorties > 60 min majoritairement en Z1–Z2).
- **Méthode par activité** (`methode.ts`) : vélo → puissance, course (route, tapis, virtuel) → allure, natation → CSS; puis FC (trail, randonnée, musculation, autre, et repli des autres), puis session-RPE. Sans rien : charge **inconnue** (vide, jamais 0), affichée « ? ». Seuils en vigueur à la date de l'activité (jour de Toronto); les sports sans FC propre (natation, musculation, autre) prennent la FC max et le LT2 de course. FC au repos : celle du jour (`wellness_daily`), sinon la moyenne des 30 jours précédents. Sans flux, repli sur le résumé (NP du .FIT, vitesse moyenne, FC moyenne), marqué « estimée à partir du résumé ». La méthode et la source sont gardées avec la charge (`activities.methode_charge`, `charge_source`; méthode vide = à calculer). Les RPE arrivent en 2c (table `session_feedback`); la recalibration de k aussi.
- **Séances planifiées** (`seance-planifiee.ts`) : chaque étape au milieu de sa plage ou de sa zone cible, avec la formule de sa cible (puissance, allure, FC), × répétitions; séance simple : durée prévue et cible. Une étape sans cible n'est pas comptée : la charge est affichée « ≥ x ». Calculée à la lecture, avec les seuils en vigueur à la date prévue : toujours à jour après un changement de seuil.
- **`daily_metrics`** (cache) : une ligne par jour et par sport (`course`, `trail`, `randonnee`, `velo` = route + home-trainer, `natation`, `musculation`, `autre`) plus `total` : charge des charges connues, `nb_inconnues`, CTL, ATL, TSB, ACWR, monotonie, contrainte. Reconstruite en entier (fonction SQL `remplacer_daily_metrics_pour`, une transaction) après chaque synchro Garmin (toujours, même sans nouvelle activité : elle est ainsi prolongée jusqu'à aujourd'hui avec une charge de 0 les jours de repos), import .FIT, tranche de l'import de l'historique et nouveau seuil (les activités du sport à partir de la date d'effet sont recalculées). Paramètres → « Recalculer toute la charge » refait tout l'historique (appels de 40 s avec progression). Exportable en CSV.
- **Affichage** : charge et méthode dans le détail d'une activité (et le découplage); charge sur chaque carte du calendrier (prévue estimée et réalisée); charge prévue et réalisée dans les totaux de la semaine (lundi → dimanche), « ≥ » quand une séance n'a pas de charge connue. Aucune couleur de conformité.

## Prévu vs réalisé (2b)

- **Liaison automatique** (`lib/metrics/liaison.ts`, pur et testé) après chaque synchro Garmin, import .FIT et tranche de l'import de l'historique (`lib/liaison/liaison.server.ts`, n'échoue jamais l'import) : même jour (début de l'activité à Toronto = date de la séance) et même famille de sport (course, trail et tapis; vélo route et home-trainer; natation; musculation; randonnée et autre). Plusieurs candidates : la durée prévue la plus proche de la durée réalisée l'emporte (une séance sans durée prévue passe après). Une séance reçoit au plus une activité (index unique en base). Les liens existants ne changent jamais.
- **`activities.liaison`** : vide = jamais décidée (candidate pour l'automatique); `auto`; `manuel` (liée à la main, ou déliée à la main si `planned_workout_id` est vide). L'automatique ne touche qu'aux activités dont `planned_workout_id` et `liaison` sont vides : un lien fait ou défait à la main n'est jamais modifié. Une activité liée reprend le type de la séance si elle n'en a pas.
- **Liaison manuelle** : carte « Séance prévue » dans le détail d'une activité et carte « Activité réalisée » dans le détail d'une séance prévue : relier, changer ou délier, parmi les éléments des 3 jours avant et après (tous sports). Choisir un élément déjà lié ailleurs déplace le lien (fonction SQL `lier_activite_seance`, une transaction).
- **Calendrier** : une séance réalisée et liée s'affiche comme une seule carte réalisée, avec « prévu : 1 h 00 · 55 » (durée et charge prévues) sous ses valeurs; elle ouvre la page de comparaison. Une séance prévue non liée et une activité sans séance s'affichent comme avant. Aucune couleur, bordure, icône ni mot de conformité. Les totaux de la semaine (lundi → dimanche) comptent toujours toutes les séances prévues.
- **Comparaison** `/calendrier/comparaison/[activité]` : prévu, réalisé et écart (réalisé − prévu, nombre signé neutre) pour la durée, la distance, le D+ et la charge; temps par zone prévu et réalisé côte à côte, aux couleurs des zones, dans le type des cibles de la séance (FC, allure ou puissance; le réalisé en allure ou en puissance est calculé depuis les flux, pauses retirées). Séance structurée : profil prévu en barres au-dessus du profil réalisé (FC, puissance ou allure, moyenne 30 s), sur le même axe du temps en mouvement. Calculs purs dans `lib/metrics/comparaison.ts` et `tempsParZoneParType` (`lib/metrics/seance-estimee.ts`).
- **Taux de réalisation** : Paramètres → Calendrier → « Afficher le taux de réalisation », désactivé par défaut, enregistré dans les métadonnées du compte (`afficher_taux_realisation`, sans migration). Activé, il ajoute sous les totaux « durée 92 % · charge 88 % » (réalisé ÷ prévu de la semaine; « — » sans prévu ou avec une charge prévue incomplète; « ≥ » si une charge réalisée manque).

## Tableau de bord (TB)

Page d'accueil `/`. Mobile : une colonne; ordinateur : 2 colonnes, puis 3. Semaines du lundi 00:00 au dimanche 23:59 à Toronto (`lib/tableau-de-bord/semaine.ts`, changements d'heure compris). Langage descriptif seulement : aucune recommandation, aucun jugement.

1. **Aujourd'hui** : séances du jour, avec les cartes du calendrier (cliquables; une séance réalisée et liée = une seule carte), ou « Aucune séance prévue ».
2. **Forme, fatigue, fraîcheur** (`daily_metrics`, ligne `total`) : tuiles CTL, ATL et TSB avec l'écart sur 7 jours (flèche et valeur) et une icône « i » (2 phrases). Repère de fraîcheur sur la valeur affichée : > +5 « frais », de −10 à +5 « neutre », de −30 à −10 « en charge », < −30 « très chargé ». Si la dernière valeur n'est pas d'aujourd'hui, sa date est affichée. Graphique sur 90 jours, projection de 14 jours en pointillé (`lib/metrics/charge/projection.ts`) et courses en repère. La projection repart des valeurs réelles et ne dépend que des séances prévues : 0 les jours sans séance; aujourd'hui (J0), une séance prévue pas encore liée s'ajoute à la charge réelle du jour, et dès qu'une activité y est liée, seule la charge réelle compte.
3. **Charge de la semaine** : réalisée et prévue (comme les totaux du calendrier, « ≥ » s'il manque des charges), ACWR et monotonie des 7 derniers jours, avec un repère discret (« au-dessus de 1,5 », « au-dessus de 2,0 »), sans couleur ni conseil.
4. **Volume de la semaine** : heures, km et D+, réalisé / prévu, par sport (pastille de la couleur du sport) et au total.
5. **Temps par zone** : barre horizontale aux couleurs des zones (Z1 gris → Z5 rouge), minutes et part de chaque zone.
6. **Les 8 dernières semaines** : heures par sport en barres empilées, et la charge de chaque semaine en ligne juste dessous, sur le même axe des semaines (deux graphiques alignés plutôt qu'un double axe : les unités diffèrent). Valeurs en tableau sous « Voir les valeurs ».
7. **Courses et synchro** : comptes à rebours en semaines et jours, dernière synchro Garmin (heure, statut), avertissement 7 jours avant l'expiration de la clé, import de l'historique s'il est en cours, bouton « Synchroniser maintenant ».

Chargement : chaque bloc est un composant serveur dans sa propre `<Suspense>` et appelle une seule fonction (`lib/tableau-de-bord/chargement.server.ts`) qui renvoie des données déjà calculées; les lectures communes (séances prévues avec leur charge estimée, activités des 8 semaines, `daily_metrics` des 97 derniers jours, courses, compte) sont mises en commun pour la requête avec `cache()` de React. Le navigateur ne fait que dessiner. Calculs purs et testés dans `lib/tableau-de-bord/` et `lib/metrics/charge/projection.ts`. Aucune migration SQL.
