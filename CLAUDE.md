# App d'entraînement — instructions pour Claude

- Spécification complète : docs/SPEC.md. La lire avant toute tâche.
- Stack : Next.js (App Router) + TypeScript strict, Tailwind + shadcn/ui, Supabase (Postgres, Auth, Storage), Recharts, Vitest. Déploiement Vercel.
- Interface en français (Québec). Unités : km, m, bpm, W, min/km. Dates au format AAAA-MM-JJ, fuseau America/Toronto.
- Toutes les formules de charge vivent dans lib/metrics/, sont pures (sans accès à la base) et ont des tests Vitest.
- Les migrations SQL vont dans supabase/migrations/. Jamais de modification manuelle du schéma.
- Les secrets passent uniquement par les variables d'environnement. Ne jamais les écrire dans le code.
- Pas d'accès réseau à Supabase ni à Garmin depuis la session : tester avec PostgreSQL local, tests/fixtures/ et des réponses simulées.
- Avant de terminer une tâche : npm run lint, npm run typecheck, npm test doivent passer.
- Travailler par petites étapes, avec un commit par fonction.
- Ne jamais commiter les fichiers de plan (ex. `.claude/plans/*.md`) : ils restent hors du dépôt.
- Règle produit : l'app ne génère, ne prescrit et ne modifie jamais une séance. Elle mesure et signale; Philippe décide.
