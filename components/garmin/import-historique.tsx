"use client";

import { History } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  annulerImportHistorique,
  avancerImportHistorique,
  demarrerImportHistorique,
  type ReponseImport,
} from "@/lib/garmin/actions-import";
import {
  libelleEtatImport,
  periodeCouverte,
  pourcentImport,
  secondesAvantReprise,
  STATUTS_A_REPRENDRE,
  type EtatImport,
} from "@/lib/garmin/import-historique";

interface Props {
  etatInitial: EtatImport | null;
  /** Date proposée par défaut (il y a 12 mois) et bornes du champ. */
  dateParDefaut: string;
  dateMin: string;
  aujourdhui: string;
}

const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

function minutesSecondes(s: number): string {
  const m = Math.floor(s / 60);
  return `${m} min ${String(s % 60).padStart(2, "0")} s`;
}

/**
 * Import de l'historique Garmin. Tant que la page est ouverte et l'import
 * actif, le composant rappelle le serveur (au plus 40 s de travail par appel).
 * En pause (429), il attend la fin du délai puis repart seul. La progression
 * est enregistrée sur le serveur : on peut fermer la page et reprendre plus tard.
 */
export function ImportHistorique({ etatInitial, dateParDefaut, dateMin, aujourdhui }: Props) {
  const [etat, setEtat] = useState(etatInitial);
  const [dateDebut, setDateDebut] = useState(dateParDefaut);
  const [message, setMessage] = useState<string | null>(null);
  /** Vrai quand l'utilisateur a lancé ou repris l'import sur cette page. */
  const [actif, setActif] = useState(false);
  const [enCours, demarrerTransition] = useTransition();
  const [maintenant, setMaintenant] = useState(() => new Date());
  const appelEnCours = useRef(false);
  const [annulationDemandee, setAnnulationDemandee] = useState(false);

  function appliquer(r: ReponseImport) {
    if (!r.ok) {
      setMessage(r.message);
      setActif(false);
      return;
    }
    setMessage(null);
    setEtat(r.etat);
    if (!r.etat || !STATUTS_A_REPRENDRE.includes(r.etat.statut) || r.etat.statut === "cle_refusee" || r.etat.statut === "erreur") {
      setActif(false);
    }
  }

  function appeler(action: () => Promise<ReponseImport>) {
    if (appelEnCours.current) return;
    appelEnCours.current = true;
    demarrerTransition(async () => {
      try {
        appliquer(await action());
      } catch {
        setMessage("Le serveur ne répond pas. Reprends l'import dans un moment.");
        setActif(false);
      } finally {
        appelEnCours.current = false;
      }
    });
  }

  const enPause = etat?.statut === "pause";
  const attente = etat ? secondesAvantReprise(etat, maintenant) : 0;

  // Horloge du compte à rebours pendant une pause.
  useEffect(() => {
    if (!enPause) return;
    const id = setInterval(() => setMaintenant(new Date()), 1000);
    return () => clearInterval(id);
  }, [enPause]);

  // Boucle : tant que l'import est actif, on rappelle le serveur dès que possible.
  useEffect(() => {
    if (!actif || !etat || enCours) return;
    if (etat.statut === "en_cours" || (etat.statut === "pause" && attente === 0)) {
      appeler(avancerImportHistorique);
    }
    // appeler est stable pour cet usage (garde appelEnCours).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actif, etat, enCours, attente]);

  const lancer = () => {
    setActif(true);
    appeler(() => demarrerImportHistorique(dateDebut));
  };
  const reprendre = () => {
    setActif(true);
    appeler(avancerImportHistorique);
  };
  const annuler = () => {
    setActif(false);
    // Un appel est peut-être en cours : on annule dès qu'il a fini sa tranche.
    setAnnulationDemandee(true);
  };

  useEffect(() => {
    if (!annulationDemandee || enCours) return;
    appeler(async () => {
      setAnnulationDemandee(false);
      return annulerImportHistorique();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annulationDemandee, enCours]);

  const aReprendre = etat !== null && STATUTS_A_REPRENDRE.includes(etat.statut);
  const pourcent = etat ? pourcentImport(etat) : 0;
  const couverte = etat ? periodeCouverte(etat) : null;

  return (
    <section aria-labelledby="titre-import-historique" className="flex flex-col gap-3">
      <h3 id="titre-import-historique" className="text-base font-medium">
        Importer l&apos;historique Garmin
      </h3>
      <p className="text-sm text-muted-foreground">
        Activités (.FIT) et santé, par tranches de 7 jours, de la plus récente à la plus ancienne. Sans doublon :
        une activité déjà importée est sautée. Tu peux fermer la page : l&apos;import reprend où il s&apos;était
        arrêté (bouton « Reprendre », ou la synchro de chaque matin).
      </p>

      {!aReprendre && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Depuis le
            <Input
              type="date"
              value={dateDebut}
              min={dateMin}
              max={aujourdhui}
              onChange={(e) => setDateDebut(e.target.value)}
              className="min-h-11 w-44"
            />
          </label>
          <Button type="button" size="lg" className="min-h-11" disabled={enCours || !dateDebut} onClick={lancer}>
            <History aria-hidden />
            Importer l&apos;historique
          </Button>
        </div>
      )}

      {etat && (
        <div className="flex flex-col gap-2 rounded-lg border p-3" aria-live="polite">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span>
              {etat.dateDebut} → {etat.dateFin}
            </span>
            <span className="tabular-nums text-muted-foreground">
              tranche {etat.tranchesFaites} / {etat.tranchesTotal}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progression de l'import"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pourcent}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full bg-primary transition-[width]" style={{ width: `${pourcent}%` }} />
          </div>
          <p className="text-sm">
            {libelleEtatImport(etat)}
            {enPause && attente > 0 && ` (${minutesSecondes(attente)})`}
            {enCours && etat.statut !== "pause" && " Traitement…"}
          </p>
          {couverte && <p className="text-sm text-muted-foreground">Période déjà couverte : {couverte}.</p>}
          <p className="text-sm text-muted-foreground">
            {pluriel(etat.activites.ajoutees, "activité ajoutée", "activités ajoutées")},{" "}
            {pluriel(etat.activites.dejaSynchronisees + etat.activites.doublons, "déjà présente", "déjà présentes")},{" "}
            {pluriel(etat.journees.ajoutees + etat.journees.misesAJour, "journée de santé", "journées de santé")}.
          </p>
          {etat.limiteSante && (
            <p className="text-sm text-muted-foreground">
              Garmin refuse les données de santé avant le {etat.limiteSante} (ou une partie d&apos;entre elles).
            </p>
          )}
          {etat.nbErreurs > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-destructive">{pluriel(etat.nbErreurs, "erreur")}</summary>
              <ul className="mt-1 list-disc pl-5 text-destructive">
                {etat.erreurs.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </details>
          )}
          {aReprendre && (
            <div className="flex flex-wrap gap-2">
              {!actif && (
                <Button type="button" size="lg" className="min-h-11" disabled={enCours} onClick={reprendre}>
                  Reprendre
                </Button>
              )}
              <Button type="button" variant="outline" size="lg" className="min-h-11" disabled={annulationDemandee} onClick={annuler}>
                {annulationDemandee ? "Annulation après la tranche en cours…" : "Annuler l'import"}
              </Button>
            </div>
          )}
        </div>
      )}

      {message && <p className="text-sm text-destructive">{message}</p>}
    </section>
  );
}
