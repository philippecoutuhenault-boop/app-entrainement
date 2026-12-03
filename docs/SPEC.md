# Cahier des charges — App d'entraînement (remplaçant TrainingPeaks)

## Vision et contexte

L'app remplace TrainingPeaks pour un seul athlète (Philippe) : planifier les séances d'avance, mesurer la charge réelle et l'ajuster selon la récupération (VFC, sommeil, Body Battery, FC au repos). Elle est construite avec Claude Code en ligne, dans un dépôt GitHub, et hébergée gratuitement.

**L'athlète décide.** Philippe choisit et planifie lui-même toutes ses séances. L'app enregistre, mesure et signale; elle ne génère, ne prescrit et ne modifie jamais une séance d'elle-même.

**Principes**

- Un seul utilisateur : pas de gestion multi-comptes, pas de facturation. Une authentification simple suffit.
- Multisport : course, trail, vélo (route et home-trainer), natation, musculation, autre. Chaque calcul existe par sport et au total.
- Zones personnelles (test lactate) plutôt que génériques, avec historique des seuils.
- Les données brutes restent chez Philippe : tout est exportable en CSV/JSON.
- Mobile d'abord pour la séance du jour et le RPE; bureau pour la planification et l'analyse.
- Les semaines vont toujours du lundi au dimanche, partout dans l'app (totaux, calendrier, graphiques, vue des semaines à venir).

**Hors périmètre (v1)** : nutrition de course, suivi d'équipement, progression natation dédiée, allure ajustée à la pente (GAP).

## Profil athlète et paramètres de référence

Ces valeurs servent de données initiales (seed) et restent modifiables dans une page Paramètres. Chaque changement de seuil est daté : un calcul passé utilise le seuil en vigueur à la date de la séance.

| Paramètre | Valeur | Source / date |
| --- | --- | --- |
| FC max | 198 bpm | observée |
| LT1 (seuil aérobie) | 160 bpm, 14 km/h | test lactate, avril 2026 |
| LT2 (seuil anaérobie) | 180 bpm, 17 km/h (3:32/km) | test lactate, avril 2026 |
| FTP vélo | 287 W | printemps 2026 |
| CSS natation | à tester | — |
| Poids | 167 lb | — |
| FC au repos | moyenne 30 jours, importée | Garmin |

**Zones FC (5 zones, test lactate)**

| Zone | FC (bpm) | Usage |
| --- | --- | --- |
| Z1 | 120–139 | récupération |
| Z2 | 140–160 | endurance (jusqu'à LT1) |
| Z3 | 161–174 | tempo |
| Z4 | 175–182 | seuil (autour de LT2) |
| Z5 | 183–198 | VO2max |

**Zones d'allure (course, à partir de LT1 = 14 km/h et LT2 = 17 km/h)**

| Zone | Vitesse (km/h) | Allure (min/km) |
| --- | --- | --- |
| Z1 | < 12,5 | plus lent que 4:48 |
| Z2 | 12,5–14,0 | 4:48–4:17 |
| Z3 | 14,0–16,0 | 4:17–3:45 |
| Z4 | 16,0–17,5 | 3:45–3:26 |
| Z5 | > 17,5 | plus rapide que 3:26 |

**Zones de puissance (vélo, FTP = 287 W)**

| Zone | % FTP | Puissance (W) |
| --- | --- | --- |
| Z1 | < 56 % | < 160 |
| Z2 | 56–75 % | 160–215 |
| Z3 | 76–90 % | 216–258 |
| Z4 | 91–105 % | 259–301 |
| Z5 | > 105 % | > 301 |

Les zones d'allure et de puissance restent modifiables dans Paramètres, chacune avec son historique.

**Règles de calcul des zones** (page Paramètres; elles redonnent exactement les tableaux ci-dessus, et chaque borne reste ajustable à la main avant l'enregistrement) :

- FC (bpm) : Z1 LT1 − 40 → LT1 − 21 · Z2 LT1 − 20 → LT1 · Z3 LT1 + 1 → LT2 − 6 · Z4 LT2 − 5 → LT2 + 2 · Z5 LT2 + 3 → FC max.
- Allure (km/h) : Z1 < LT1 − 1,5 · Z2 LT1 − 1,5 → LT1 · Z3 LT1 → LT2 − 1 · Z4 LT2 − 1 → LT2 + 0,5 · Z5 > LT2 + 0,5. Affichage en min/km = 60 / km/h, arrondi à la seconde.
- Puissance (W) : b = ⌊% × FTP⌋ pour 56, 75, 90 et 105 %. Z1 < b56 · Z2 b56 → b75 · Z3 b75 + 1 → b90 · Z4 b90 + 1 → b105 · Z5 ≥ b105 + 1.
- Un nouveau seuil de course s'applique aussi au trail et à la randonnée (mêmes zones FC). Un ancien seuil n'est jamais modifié : le nouveau s'applique à partir de sa date d'effet.

**Zones FC par sport** : la table `thresholds` contient des seuils séparés par sport.

- Course, trail et randonnée : les zones FC du test lactate ci-dessus.
- Vélo : provisoirement, les zones FC de course moins 8 bpm, marquées « estimées » jusqu'à un test vélo.
- Natation : pas de zones FC. La charge vient de la CSS une fois mesurée, sinon du session-RPE.

**Calendrier de courses à pré-charger**

| Course | Date | Priorité |
| --- | --- | --- |
| 15 km des Pichous (course test) | 6 mars 2027 | C |
| Demi-marathon (objectif 1 h 12–1 h 13) | 1er mai 2027 | B |
| Ironman 70.3 | fin juin 2027 | B |
| Trail 40–65 km | septembre 2027 | A |
| Marathon de Montréal | octobre 2027 | B |

## Sources de données

La source principale est la clé API personnelle Garmin (gratuite depuis le 21 octobre 2026) : elle donne les activités (JSON et fichiers .FIT complets) et les données de santé (VFC, Body Battery quotidien, sommeil, FC au repos) en lecture seule. Les autres sources servent d'appoint ou d'import ponctuel.

| Source | Ce qu'elle fournit | Usage dans l'app | Limites |
| --- | --- | --- | --- |
| Garmin Personal API (https://developer.garmin.com/gc-developer-program/overview) | Activités (JSON, .FIT), santé (JSON) | Synchro quotidienne automatique (activités + récupération) | Lecture seule : impossible d'envoyer une séance à la montre. Clé à renouveler (30 jours à 1 an). Certains champs Garmin (VO2max, temps de récupération) peuvent être retirés. |
| Fichiers .FIT (import manuel) | Activité complète seconde par seconde | Glisser-déposer, et plan B si l'API change | Manuel |
| Strava API | Activités (résumés et flux) | Optionnel : historique ou activités hors Garmin | Pas de VFC, sommeil ni Body Battery; conditions d'utilisation strictes depuis juin 2026 |
| intervals.icu API | Activités et bien-être déjà calculés | Optionnel : plan B ou validation croisée des calculs | Accès aux activités Garmin par des tiers modifié en oct. 2026 |
| Historique Garmin (Personal API) | Activités (.FIT) et santé passées | Import unique depuis une date choisie (par défaut : 12 mois), bouton dans Paramètres | Limites d'appels (429) et période maximale non documentées : l'import se met en pause, reprend, et signale la date la plus ancienne acceptée |
| Saisie manuelle | RPE, humeur, courbatures, stress, douleurs, musculation | Formulaire mobile après chaque séance et le matin | — |

**Règles d'intégration**

- La clé Garmin est un secret : variable d'environnement côté serveur, jamais dans le code ni dans le navigateur.
- Jeton Garmin : `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token` avec l'en-tête `Authorization: ApiKey <clé>`. Le jeton dure 24 h, sans jeton de rafraîchissement : on en redemande un avec la clé. Il est gardé en mémoire côté serveur, jamais en base ni dans le navigateur.
- La documentation Swagger de Garmin exige une connexion. Pour obtenir de vraies réponses, une page « Diagnostic Garmin » (sous-étape 1e), protégée par la connexion, appelle les points d'accès d'activités et de santé des 3 derniers jours et affiche le JSON brut. Des exemples anonymisés sont ensuite copiés dans `tests/fixtures/garmin/` pour les tests.
- La date d'expiration de la clé est saisie manuellement dans la page Paramètres. L'app affiche un avertissement 7 jours avant cette date. Si Garmin refuse la clé (erreur 401), la page d'état de la synchro affiche « Clé Garmin expirée ou invalide ».
- Chaque activité importée garde sa source et son identifiant externe, pour éviter les doublons (Garmin + Strava + .FIT).
- Import de l'historique Garmin : mêmes points d'accès et même règle anti-doublon que la synchro quotidienne (même identifiant Garmin, ou même famille de sport à 60 s près). La période est découpée en tranches de 7 jours, de la plus récente à la plus ancienne. La progression est enregistrée après chaque tranche : un import interrompu reprend à la tranche suivante, sans recommencer. Une erreur 429 (trop d'appels) met l'import en pause puis le reprend plus tard, sans le faire échouer. Si Garmin refuse une période trop ancienne, l'import s'arrête et affiche la date limite.
- Le fichier .FIT brut est conservé : tous les calculs (zones, charge, découplage) peuvent être refaits quand un seuil change.
- Les séances structurées sont exportées en .FIT (montre, transfert manuel) et en .ZWO (home-trainer), puisque l'API ne permet pas l'envoi automatique.

## Architecture technique

Une app web Next.js hébergée sur Vercel, avec une base Supabase (Postgres), couvre tous les besoins sans frais pour un seul utilisateur. Chaque push sur GitHub déploie automatiquement une version de test sur Vercel.

Flux : les sources (Garmin Personal API, fichiers .FIT, Strava optionnel) entrent toutes par l'app Next.js (synchro Garmin par Cron, calculs dans lib/metrics, pages et routes API). L'app lit et écrit dans Supabase Postgres et Supabase Storage, appelle l'API Claude pour le bilan, et sert le navigateur et la PWA mobile. Les sources n'écrivent jamais directement dans la base : tout passe par l'app, qui dédoublonne, calcule et enregistre.

| Couche | Choix | Pourquoi |
| --- | --- | --- |
| Interface + API | Next.js (App Router), TypeScript | Un seul projet pour les pages et le serveur |
| Style | Tailwind CSS + shadcn/ui | Composants prêts, rendu propre sur mobile |
| Base de données | Supabase Postgres | SQL pour les agrégats; offre gratuite suffisante |
| Authentification | Supabase Auth (courriel, lien magique) | Un seul compte, aucun mot de passe à gérer |
| Fichiers .FIT | Supabase Storage | Conserver les fichiers bruts pour recalculer |
| Lecture .FIT | `@garmin/fitsdk` (SDK officiel) | Lit les flux FC, allure, puissance, altitude |
| Graphiques | Recharts | Courbes CTL/ATL/TSB, histogrammes de zones |
| Calendrier | dnd-kit + grille maison | Glisser-déposer des séances |
| Tâches planifiées | Vercel Cron (1 fois par jour, 6 h, heure de Montréal) | Synchro Garmin et recalcul quotidien |
| Mobile | PWA (installable sur l'écran d'accueil) | Pas de publication dans l'App Store |
| Bilan IA | API Claude (SDK Anthropic) | Bilan hebdomadaire généré à partir des données |
| Tests | Vitest | Chaque formule de charge testée avec des cas connus |

**Variables d'environnement (Vercel uniquement)** : secrets côté serveur `GARMIN_API_KEY`, `SUPABASE_SECRET_KEY`, `ANTHROPIC_API_KEY`, `CRON_SECRET`, `ALLOWED_EMAIL`; publiques (navigateur, protégées par la RLS) `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

L'API Claude est facturée à l'usage; cette fonction reste désactivée jusqu'à la phase 5.

**Contrainte de développement** : les sessions Claude Code en ligne n'ont pas accès réseau à Supabase ni à Garmin. Claude Code teste avec le PostgreSQL local de sa machine, des fichiers d'exemple (`tests/fixtures/`) et des réponses d'API simulées. Les tests avec les vraies données se font sur l'aperçu Vercel.

## Modèle de données

Treize tables. La séance planifiée et l'activité réalisée sont deux tables distinctes, reliées une fois l'activité associée à sa séance : ce lien permet la comparaison prévu / réalisé.

| Table | Champs principaux | Rôle |
| --- | --- | --- |
| `thresholds` | date_effet, sport, fc_max, lt1_fc, lt2_fc, lt1_allure, lt2_allure, ftp, css | Seuils datés; le calcul prend celui en vigueur à la date |
| `zones` | threshold_id, type (fc / allure / puissance), numéro, min, max | Bornes des zones |
| `races` | nom, date, sport, distance, priorité (A/B/C), objectif | Calendrier de courses et comptes à rebours |
| `training_blocks` | race_id, type (base, construction, spécifique, affûtage, décharge), début, fin, charge_cible | Blocs tracés par Philippe |
| `workout_templates` | nom, sport, structure (JSON des étapes), durée, charge_estimée, tags | Bibliothèque de séances types |
| `planned_workouts` | date, sport, type, template_id, structure, durée_prévue, distance_prévue, d+_prévu, charge_prévue, statut | Séances au calendrier |
| `activities` | source, id_externe, début, sport, type, durée, distance, d+, fc_moy, puissance_moy, temps_par_zone (JSON), charge, découplage, fichier_fit, planned_workout_id, liaison (auto / manuel) | Séances réalisées et leurs métriques calculées |
| `activity_streams` | activity_id, flux compressés (temps, FC, allure, puissance, altitude) | Données seconde par seconde pour les recalculs et les courbes de records |
| `wellness_daily` | date, vfc_rmssd, fc_repos, sommeil_durée, sommeil_score, body_battery_max, body_battery_min, stress_moy | Données de récupération Garmin |
| `daily_log` | date, humeur, courbatures, stress, motivation (1 à 5), notes | Journal subjectif du matin |
| `session_feedback` | activity_id, rpe (1 à 10), notes | RPE après chaque séance |
| `injuries` | zone_corps, début, fin, intensité (0 à 10), notes | Suivi des douleurs et blessures |
| `daily_metrics` | date, sport (ou total), charge, ctl, atl, tsb, acwr, monotonie, contrainte, score_préparation | Résultats calculés chaque jour (cache) |

`daily_metrics` est une table de cache : elle se reconstruit entièrement à partir des autres tables, par exemple après un changement de seuil. La synchro quotidienne (et le bouton « Synchroniser maintenant ») la prolonge toujours jusqu'à aujourd'hui, même sans nouvelle activité (charge 0 les jours de repos); le tableau de bord affiche la date de la dernière valeur si elle n'est pas celle d'aujourd'hui.

**Type de séance** : le champ `type` de `planned_workouts` et d'`activities` est facultatif. Ses valeurs sont : `recuperation`, `endurance`, `sortie_longue`, `tempo`, `seuil`, `intervalles`, `vo2max`, `competition`, `technique`, `musculation`. La valeur `competition` (affichée « Course » avec une étoile) se distingue du sport « course ». Une activité liée à une séance planifiée reprend le type de cette séance, et ce type reste modifiable. Le champ arrive avec l'étape 2a.

**Couleurs des sports** : les couleurs choisies dans Paramètres sont rangées comme la date d'expiration de la clé Garmin, dans les métadonnées du compte Supabase Auth (champ `couleurs_sports`). Il n'y a donc pas de nouvelle table. Sans valeur enregistrée, l'app prend les couleurs par défaut du fichier de thème.

## Spécifications fonctionnelles

Cinq modules. Chaque fonction est marquée de la phase où elle sera construite (P1 à P5), et, pour les phases 2 et 3, de son étape (2a, 2b, 2c, TB, 3a, 3b, 3c; voir la feuille de route).

### 1. Planification et périodisation

- **Calendrier** (P2 · 2a) : vues semaine (du lundi au dimanche) et mois, glisser-déposer d'une séance d'un jour à l'autre, copier-coller une semaine. Chaque séance est une carte à la couleur de son sport, avec la pastille de son type. Chaque jour affiche le prévu et le réalisé côte à côte, de façon neutre (voir « Affichage et couleurs »), avec les totaux de la semaine (heures, km, D+, charge) par sport. La charge s'ajoute après l'étape 3a.
- **Bibliothèque de séances types** (P2 · 2a) : créer, dupliquer et étiqueter des séances (intervalles, sortie longue, brique, natation technique, musculation). Glisser une séance type sur le calendrier crée une séance planifiée.
- **Éditeur de séances structurées et d'intervalles** (P2 · 2a) : étapes échauffement / effort / récupération / retour au calme, répétitions (ex. 5 × [4 min Z4 + 2 min Z1]), cible en zone FC, en allure ou en watts. Durée et distance estimées calculées automatiquement; la charge estimée s'ajoute à l'étape 3a.
- **Export de séances** (P5) : fichier .FIT (montre) et .ZWO (home-trainer).
- **Courses et priorités A/B/C** (P2 · 2a) : compte à rebours en semaines vers chaque course, affiché sur le tableau de bord (étape TB).
- **Blocs d'entraînement** (P3 · 3c) : Philippe trace lui-même ses blocs (charge, décharge, affûtage) sur le calendrier et peut y inscrire une charge cible par semaine. L'app affiche l'écart entre cette cible et la charge planifiée ou réalisée, en nombre et sans couleur de conformité, sans rien générer.
- **Vue des semaines à venir** (P3 · 3c) : tableau et graphique des 4 à 26 prochaines semaines (période réglable). Pour chaque semaine (du lundi au dimanche) : heures, km, D+ et charge prévus, par sport et au total; charge cible du bloc en regard, avec l'écart; CTL, ATL et TSB projetées en fin de semaine; courses A/B/C en repère. Rien n'est généré automatiquement : la vue se calcule seulement à partir des séances que Philippe planifie et des cibles qu'il inscrit. Une semaine sans séance planifiée compte une charge de 0; sans cible inscrite, aucun écart n'est affiché. La charge des séances planifiées suit la règle « Charge estimée d'une séance planifiée » (voir Formules).
- **Import de l'historique Garmin** (P1) : bouton dans Paramètres, date de début au choix (par défaut : il y a 12 mois), progression visible, reprise possible.

### 2. Analyse de charge

- **Graphique Forme / Fatigue / Fraîcheur** (P3 · 3b) : CTL, ATL et TSB sur la période choisie, avec les courses en marqueurs et une projection selon les séances planifiées.
- **Charge par sport** (P3 · 3b) : course, vélo, natation, musculation séparés et total.
- **ACWR et monotonie** (P3 · 3b; calculs en 3a) : alerte visible quand l'ACWR dépasse 1,5 ou que la monotonie dépasse 2,0 sur 7 jours.
- **Prévu vs réalisé** (P2 · 2b, avec la charge de 3a) : liaison automatique d'une activité à la séance planifiée du même jour (à Toronto) et de la même famille de sport (course, trail et tapis; vélo route et home-trainer; natation; musculation; randonnée et autre), la durée prévue la plus proche départageant plusieurs candidates, une activité au plus par séance. Les liens existants ne changent pas, et un lien fait ou défait à la main n'est jamais modifié par l'automatique. Liaison manuelle depuis le détail d'une activité ou d'une séance. Au calendrier, une séance réalisée et liée est une seule carte avec la mention « prévu : durée · charge ». Pour chaque séance : prévu, réalisé et écart de durée, de distance, de D+ et de charge, temps en zone côte à côte et, pour une séance structurée, profil prévu au-dessus du profil réalisé. Pour chaque semaine : prévu et réalisé côte à côte; le taux de réalisation (%) est une option de Paramètres, désactivée par défaut. Le prévu et le réalisé sont côte à côte, sans couleur ni bordure de conformité.
- **Distribution de l'intensité** (P3 · 3b) : part du temps en Z1–Z2, Z3 et Z4–Z5 par semaine et par bloc, comparée à une cible (ex. 80/20).
- **Statistiques cumulées** (P1) : heures, km, D+ et temps par zone par semaine (du lundi au dimanche), mois, bloc et année, par sport et au total.

### 3. Récupération et préparation

- **Score de préparation quotidien** (P4) : de 0 à 100, calculé chaque matin après la synchro Garmin, avec le détail de chaque composante (VFC, FC au repos, sommeil, Body Battery, journal subjectif, TSB).
- **Signaux d'alerte** (P4) : constats factuels affichés à côté de la séance du jour, sans recommandation. Exemple : « VFC sous ta normale depuis 2 jours » à côté d'une séance de qualité prévue. La décision reste à Philippe.
- **Journal subjectif** (P2 · 2c) : formulaire du matin en 15 secondes (humeur, courbatures, stress, motivation, de 1 à 5) et RPE après chaque séance.
- **Session-RPE** (P3 · formule en 3a, RPE saisis à partir de 2c) : charge = durée (min) × RPE, utilisée pour la musculation, la natation et toute séance sans FC fiable.
- **Douleurs et blessures** (P4) : zone du corps, intensité de 0 à 10, historique; une douleur active apparaît sur le tableau de bord.

### 4. Performance et tests

- **Historique des seuils** (P1) : saisie datée de LT1, LT2, FC max, FTP, CSS; rappel de retest après 10 semaines; recalcul des zones et des métriques passées sur demande.
- **Courbes de records** (P5) : meilleure puissance (vélo) et meilleure allure (course) pour 5 s, 1 min, 5 min, 20 min, 60 min, et 1 km, 5 km, 10 km, semi; comparaison sur 6 semaines, 3 mois, 1 an.
- **Prédicteur de temps de course** (P5) : estimation du demi-marathon à partir des meilleures performances récentes (formule de Riegel) et de l'allure au seuil, comparée à l'objectif de 1 h 12–1 h 13.
- **Découplage aérobie** (P3 · 3b) : calculé pour chaque sortie de plus de 60 min majoritairement en Z1–Z2; tendance sur les 8 dernières semaines.

### 5. Côté pratique

- **Tableau de bord** (P1, enrichi à chaque phase; version centrale à l'étape TB) : la séance du jour en haut, puis quatre blocs centraux :
  - **Indice de charge** : ATL et charge de la semaine en cours;
  - **Forme** : CTL et TSB;
  - **Volume de la semaine** (du lundi au dimanche) : heures, km et D+, par sport et au total;
  - **Comptes à rebours** vers les courses A/B/C.

  Le score de préparation s'ajoute en phase 4.
- **Bilan hebdomadaire par Claude** (P5) : chaque dimanche soir, résumé de la semaine (volume, séances clés, charge, récupération, prévu vs réalisé) et points à surveiller, sans prescrire de séances. Le bilan est enregistré et consultable.
- **PWA mobile** (P2 · 2c) : installable, écran « Aujourd'hui » (séance, cible, journal du matin, RPE).
- **Export** (P1) : toutes les tables en CSV/JSON.

## Affichage et couleurs

Ces règles valent partout dans l'app : calendrier, tableau de bord, graphiques, écran « Aujourd'hui ».

**Couleurs des zones (FC, allure, puissance)**

| Zone | Couleur |
| --- | --- |
| Z1 | gris |
| Z2 | bleu |
| Z3 | vert |
| Z4 | orange |
| Z5 | rouge |

- Elles sont définies une seule fois dans le fichier de thème partagé : les variables `--zone-1` à `--zone-5` de `app/globals.css`. Aucun composant n'écrit de couleur en dur. La rampe bleue actuelle est remplacée par ces couleurs.
- Chaque couleur a une variante claire et une variante sombre, lisibles sur le fond de chaque mode : contraste d'au moins 3:1 pour les barres et les pastilles, et de 4,5:1 pour le texte.
- Le numéro de la zone est toujours écrit (légende, étiquette ou info-bulle) : la couleur seule ne porte jamais l'information.

**Couleur des cartes selon le sport**

| Sport | Couleur par défaut |
| --- | --- |
| Course | violet |
| Trail | brun |
| Vélo (route et home-trainer) | jaune moutarde |
| Natation | turquoise |
| Musculation | rose |
| Randonnée et autre | gris foncé |

Les couleurs par défaut sont dans le même fichier de thème (variables `--sport-*`). Chaque couleur se modifie dans Paramètres; le choix est enregistré dans les métadonnées du compte (voir « Modèle de données »). La même règle de lisibilité en mode clair et sombre s'applique.

**Pastille du type de séance** (champ `type` des séances planifiées et réalisées)

| Type | Pastille |
| --- | --- |
| Récupération | gris |
| Endurance, sortie longue | bleu |
| Tempo | vert |
| Seuil | orange |
| Intervalles, VO2max | rouge |
| Course (compétition) | noir, avec une étoile |
| Technique, musculation | contour neutre, sans remplissage |

Les pastilles reprennent les couleurs des zones (gris, bleu, vert, orange, rouge) du fichier de thème. La pastille porte toujours le nom du type, en texte ou en info-bulle. Une séance sans type n'a pas de pastille.

**Aucune couleur de conformité**

- Pas de vert, de jaune ni de rouge, ni de bordure, selon le respect du plan.
- Le prévu et le réalisé s'affichent côte à côte de façon neutre. Les écarts et le taux de réalisation sont des nombres, sans couleur.
- La même règle vaut pour l'écart entre la charge cible d'un bloc et la charge planifiée ou réalisée.
- Les seules couleurs d'une séance sont celle de son sport (carte), celle de son type (pastille) et celles des zones.

## Formules et algorithmes

Toutes les charges sont exprimées dans une seule unité équivalente au TSS, où 1 heure au seuil = 100 points. Ainsi, course, vélo, natation et musculation s'additionnent. Chaque formule vit dans un module `lib/metrics/` isolé et testé.

### Charge d'une séance (ordre de priorité)

1. **Puissance (vélo)** : IF = NP / FTP, où NP est la puissance normalisée (moyenne mobile 30 s, puissance 4, moyenne, racine 4e).
   `TSS = (durée_s × NP × IF) / (FTP × 3600) × 100`
2. **Allure (course sur route ou piste)** : IF = vitesse normalisée / vitesse à LT2 (17 km/h).
   `rTSS = durée_h × IF² × 100`
3. **Fréquence cardiaque (trail, randonnée, home-trainer sans capteur, défaut)** : TRIMP de Banister calculé seconde par seconde, puis ramené à l'échelle TSS (1 h à LT2 = 100). Le trail passe par la FC, puisque l'allure en terrain accidenté sous-estime l'effort.
   `HRr = (FC − FC_repos) / (FC_max − FC_repos)`
   `TRIMP = Σ Δt_min × HRr × 0,64 × e^(1,92 × HRr)`
   `hrTSS = TRIMP / TRIMP(1 h à LT2) × 100`
4. **Natation** : IF = vitesse / CSS (à mesurer). Tant que la CSS n'est pas mesurée, la charge vient du session-RPE.
   `sTSS = durée_h × IF³ × 100`
   À partir de l'étape 2c (RPE saisis) : sans CSS, la natation prend d'abord le session-RPE, puis la FC seulement s'il n'y a pas de RPE, car la FC en natation sous-estime l'effort. Jusque-là (3a), l'ordre est CSS, puis FC, puis session-RPE.
5. **Session-RPE (musculation, natation sans montre, toute séance sans données fiables)** : charge = durée (min) × RPE × k. Valeur de départ : k = 0,2. Le facteur k est ensuite recalibré automatiquement par régression sur les séances qui ont à la fois une hrTSS et un RPE.

### Charge estimée d'une séance planifiée

Une séance planifiée reçoit une charge estimée avec les mêmes formules que les séances réalisées, selon le même ordre de priorité et les seuils en vigueur à la date prévue.

- **Séance structurée** : somme des charges de chaque étape, chacune calculée à partir de sa durée et de sa cible.
- **Séance non structurée** (ex. « sortie longue 2 h en Z2 ») : la formule du sport est appliquée à la durée prévue, avec une intensité constante égale au milieu de la zone cible (FC, allure ou puissance).
- **Sans zone cible** : charge prévue saisie à la main, ou session-RPE à partir d'un RPE prévu.

La projection de la CTL, de l'ATL et de la TSB repart des valeurs réelles du jour, puis applique les équations ci-dessous aux charges prévues, jour par jour (0 les jours sans séance planifiée). Aujourd'hui (J0), une séance planifiée qui n'est pas encore liée à une activité s'ajoute à la charge réelle du jour; dès qu'une activité y est liée, seule la charge réelle compte.

### Forme, fatigue, fraîcheur

Calcul quotidien par moyenne mobile exponentielle, avec une charge de 0 les jours de repos. Constantes : 42 jours pour la CTL, 7 jours pour l'ATL.

- `CTL_t = CTL_(t−1) + (TSS_t − CTL_(t−1)) / 42`
- `ATL_t = ATL_(t−1) + (TSS_t − ATL_(t−1)) / 7`
- `TSB_t = CTL_(t−1) − ATL_(t−1)`

### ACWR, monotonie et contrainte

- ACWR = charge moyenne des 7 derniers jours / charge moyenne des 28 derniers jours. Zone prévue : 0,8 à 1,3. Alerte au-dessus de 1,5.
- Monotonie (Foster) = moyenne quotidienne sur 7 jours / écart-type sur 7 jours. Alerte au-dessus de 2,0.
- Contrainte = charge de la semaine × monotonie.

### Temps en zones

Chaque seconde du flux FC (ou allure, ou puissance) est classée dans la zone en vigueur à la date de la séance. Les secondes sans signal sont exclues et comptées à part.

### Score de préparation (0 à 100)

Chaque composante est comparée à la normale personnelle de Philippe, pas à une norme de population.

- **VFC** : moyenne sur 7 jours de ln(rMSSD), comparée à une référence sur 60 jours (moyenne ± 0,5 écart-type). Dans la zone = 100, sous la zone = score décroissant.
- **FC au repos** : écart en bpm à la moyenne sur 30 jours (+5 bpm ou plus = 0).
- **Sommeil** : durée par rapport à la cible (8 h par défaut, réglable) et score de sommeil Garmin.
- **Body Battery** : valeur maximale au réveil.
- **Subjectif** : moyenne du journal du matin.
- **TSB** : pénalité sous −20.

Pondérations de départ (modifiables dans les paramètres) :

| Composante | Poids |
| --- | --- |
| VFC | 35 % |
| Sommeil | 20 % |
| FC au repos | 15 % |
| Body Battery | 10 % |
| Subjectif | 10 % |
| TSB | 10 % |

Si une donnée manque, son poids est redistribué sur les autres. Le score indique combien de composantes ont servi au calcul.

### Découplage aérobie

La séance est coupée en deux moitiés, hors échauffement de 10 min. EF = vitesse (ou puissance) / FC moyenne de la moitié. Sous 5 % = bonne endurance de base.

`Découplage (%) = (EF1 − EF2) / EF1 × 100`

### Prédicteur de temps (Riegel)

`T2 = T1 × (D2 / D1)^1,06`

Le prédicteur part des meilleures performances des 8 dernières semaines (épreuves ou segments d'au moins 5 km) et affiche une fourchette, pas un temps unique.

## Feuille de route

Dès la phase 1, l'app sert au quotidien et remplace les statistiques de TrainingPeaks. Chaque phase ajoute une couche sans casser la précédente. Une phase est terminée seulement quand tous ses critères sont vérifiés sur de vraies données.

| Phase | Contenu |
| --- | --- |
| 1 · Données et statistiques | Import .FIT, synchro Garmin et import de l'historique Garmin, seuils et zones, heures / km / D+ / temps en zones, export CSV |
| 2 · Planification | Calendrier glisser-déposer, séances types et structurées, courses A/B/C, prévu vs réalisé, journal, PWA |
| 3 · Analyse de charge | TSS / hrTSS / sRPE, forme-fatigue-fraîcheur, ACWR et monotonie, distribution 80/20, découplage, blocs, vue des semaines à venir |
| 4 · Récupération | Score de préparation quotidien, signaux d'alerte factuels, suivi des douleurs et blessures |
| 5 · Analyses avancées | Courbes de records, prédicteur de temps, export .FIT / .ZWO, bilan hebdomadaire par Claude |

**Ordre de construction des phases 2 et 3** : une session Claude Code par étape, dans l'ordre ci-dessous. Les phases 2 et 3 sont entremêlées pour que la charge soit disponible dès la comparaison prévu / réalisé.

| Ordre | Étape | Contenu |
| --- | --- | --- |
| 1 | 2a · Calendrier et séances | Calendrier semaine et mois (glisser-déposer, copier une semaine), bibliothèque de séances types, éditeur de séances structurées et d'intervalles, champ `type` et pastilles, couleurs des zones et des sports (fichier de thème, Paramètres), courses A/B/C |
| 2 | 3a · Formules de charge | Dans `lib/metrics/` : TSS, rTSS, hrTSS, sTSS, session-RPE, charge estimée d'une séance planifiée, CTL / ATL / TSB, ACWR, monotonie et contrainte; table `daily_metrics` |
| 3 | 2b · Prévu vs réalisé | Liaison automatique activité ↔ séance, écarts de durée, de distance, de charge et de temps en zone, taux de réalisation, affichage neutre |
| 4 | TB · Tableau de bord | Indice de charge (ATL, charge de la semaine), forme (CTL, TSB), volume de la semaine du lundi au dimanche (heures, km, D+ par sport et au total), comptes à rebours, séance du jour |
| 5 | 2c · Journal, RPE et PWA | Journal du matin, RPE après chaque séance, PWA installable et écran « Aujourd'hui » |
| 6 | 3b · Graphiques détaillés | Forme / fatigue / fraîcheur avec projection, charge par sport, alertes ACWR et monotonie, distribution de l'intensité, découplage aérobie |
| 7 | 3c · Blocs et semaines à venir | Blocs d'entraînement avec charge cible, vue des semaines à venir |

La formule session-RPE est écrite et testée à l'étape 3a; elle reçoit de vrais RPE à partir de l'étape 2c.

**Critères d'acceptation**

- **Phase 1** : la dernière activité Garmin apparaît seule le lendemain matin; un .FIT importé donne la même durée, la même distance et le même D+ que Garmin Connect (à 1 % près); le temps en zones total égale la durée avec signal FC; l'historique Garmin depuis la date choisie est importé sans doublon, et un import interrompu reprend où il s'était arrêté.
- **Étape 2a** : planifier une semaine complète prend moins de 5 minutes; les couleurs des zones, des sports et des types restent lisibles en mode clair et sombre.
- **Étape 3a** : 1 h à FC stable de 180 bpm donne une hrTSS de 100 ± 2 (test unitaire); une séance planifiée « 2 h en Z2 » reçoit la même charge qu'une activité de 2 h à FC constante au milieu de Z2 (test unitaire); l'alerte ACWR se déclenche sur un jeu de test; la CTL recalculée sur l'historique reste cohérente avec les valeurs de TrainingPeaks ou d'intervals.icu (écart de moins de 10 %).
- **Étape 2b** : une activité se lie seule à la séance planifiée du même jour et du même sport; aucune couleur ni bordure ne dépend du respect du plan.
- **Étape TB** : les totaux de la semaine vont du lundi au dimanche et égalent la somme des activités de ces 7 jours.
- **Étape 2c** : le RPE se saisit depuis le téléphone en moins de 15 secondes.
- **Étapes 3b et 3c** : la projection CTL / ATL / TSB ne dépend que des séances planifiées par Philippe; une semaine sans séance planifiée compte une charge de 0.
- **Phase 4** : le score est prêt chaque matin avant 7 h; chaque score montre ses composantes; une donnée manquante ne bloque pas le calcul.
- **Phase 5** : un .ZWO exporté s'ouvre dans l'app du home-trainer; le bilan du dimanche cite les chiffres réels de la semaine, sans en inventer.

## CLAUDE.md suggéré (racine du dépôt)

```markdown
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
- Règle produit : l'app ne génère, ne prescrit et ne modifie jamais une séance. Elle mesure et signale; Philippe décide.
```
