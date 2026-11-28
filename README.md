# App d'entraînement

App web personnelle pour planifier les séances, mesurer la charge réelle et suivre la récupération (remplaçant de TrainingPeaks). Spécification complète : [docs/SPEC.md](docs/SPEC.md).

Stack : Next.js (App Router) + TypeScript strict, Tailwind CSS + shadcn/ui, Supabase (Postgres, Auth), Vitest. Déploiement Vercel.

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

- Migrations : `supabase/migrations/` (une par table, plus la fonction `ajouter_seuil`), jamais de modification manuelle du schéma. Phase 1 : `thresholds`, `zones`, `races`, `activities`, `activity_streams`, `wellness_daily`.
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

Base déjà installée (1b) : coller seulement les nouvelles migrations dans l'éditeur SQL, par exemple `supabase/migrations/20261128000800_ajouter_seuil.sql` (1c).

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
