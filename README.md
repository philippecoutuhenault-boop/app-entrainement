# App d'entraînement

App web personnelle pour planifier les séances, mesurer la charge réelle et suivre la récupération (remplaçant de TrainingPeaks). Spécification complète : [docs/SPEC.md](docs/SPEC.md).

Stack : Next.js (App Router) + TypeScript strict, Tailwind CSS + shadcn/ui, Vitest. Supabase et Vercel arrivent aux sous-étapes suivantes.

## Lancer le projet

Prérequis : Node.js 22 ou plus récent, npm.

```bash
npm install
cp .env.example .env.local   # puis remplir les valeurs (non requises en 1a)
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

Avant chaque commit poussé : `npm run lint`, `npm run typecheck` et `npm test` doivent passer.

## Variables d'environnement

Toutes côté serveur, jamais dans le code ni dans le navigateur. En local : `.env.local` (ignoré par Git). En ligne : variables d'environnement Vercel. Les noms sont dans `.env.example`, sans valeurs.

| Variable | Usage | Requise à partir de |
| --- | --- | --- |
| `SUPABASE_URL` | URL du projet Supabase | 1b |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé de service Supabase (serveur seulement) | 1b |
| `ALLOWED_EMAIL` | Seul courriel autorisé à se connecter | 1b |
| `GARMIN_API_KEY` | Clé API personnelle Garmin | 1e |
| `CRON_SECRET` | Protège la route de synchro appelée par Vercel Cron | 1e |
| `ANTHROPIC_API_KEY` | Bilan hebdomadaire par Claude (désactivé jusqu'à la phase 5) | P5 |
