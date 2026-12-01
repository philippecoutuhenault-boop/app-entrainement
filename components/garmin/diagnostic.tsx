"use client";

import { Download } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appelAdresse, appelDiagnostic, type ReponseDiagnostic } from "@/lib/garmin/actions-diagnostic";
import {
  activitesDeLaListe,
  anonymiser,
  nomFichier,
  texteCorps,
  type ActiviteListee,
} from "@/lib/garmin/affichage";
import type { ResultatAppel } from "@/lib/garmin/client";
import { POINTS_ACCES, TYPES_DIAGNOSTIC, type TypeDiagnostic } from "@/lib/garmin/points-acces";

interface Entree {
  cle: string;
  libelle: string;
  reponse: ReponseDiagnostic | "en_cours";
}

function horodatage(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function telecharger(r: ResultatAppel, anonyme = false) {
  if (anonyme && r.corps.type !== "json") return;
  const corps = anonyme && r.corps.type === "json" ? { type: "json" as const, valeur: anonymiser(r.corps.valeur) } : r.corps;
  const blob =
    r.corps.type === "binaire"
      ? new Blob([Uint8Array.from(atob(r.corps.base64), (c) => c.charCodeAt(0))], {
          type: r.typeContenu ?? "application/octet-stream",
        })
      : new Blob([texteCorps(corps)], {
          type: corps.type === "json" ? "application/json" : "text/plain",
        });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier(r.pointAcces, corps, anonyme ? `${horodatage()}-anonymise` : horodatage());
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function couleurStatut(statut: number): "secondary" | "attention" {
  return statut >= 200 && statut < 300 ? "secondary" : "attention";
}

function Resultat({ r }: { r: ResultatAppel }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={couleurStatut(r.statut)}>HTTP {r.statut}</Badge>
        {r.typeContenu && <span className="text-xs text-muted-foreground">{r.typeContenu}</span>}
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => telecharger(r)}>
          <Download aria-hidden data-icon="inline-start" />
          Télécharger
        </Button>
        {r.corps.type === "json" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => telecharger(r, true)}
            title="Retire lat, lon, lng, latitude, longitude, les champs finissant par Latitude ou Longitude, et ceux contenant Position ou Polyline"
          >
            <Download aria-hidden data-icon="inline-start" />
            Télécharger (anonymisé)
          </Button>
        )}
      </div>
      <code className="text-xs break-all">GET {r.pointAcces}</code>
      {r.message && <p className="text-sm font-medium text-destructive">{r.message}</p>}
      <pre className="max-h-96 overflow-auto rounded bg-muted p-2 text-xs">{texteCorps(r.corps)}</pre>
    </div>
  );
}

/** Boutons d'appel par type de données, saisie libre d'adresse, résultats bruts. */
export function Diagnostic() {
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [occupe, setOccupe] = useState(false);
  const [idActivite, setIdActivite] = useState("");
  const [adresse, setAdresse] = useState("");
  const [activites, setActivites] = useState<ActiviteListee[]>([]);
  const compteur = useRef(0);

  async function lancer(libelle: string, appel: () => Promise<ReponseDiagnostic>, type?: TypeDiagnostic) {
    if (occupe) return;
    setOccupe(true);
    compteur.current += 1;
    const cle = String(compteur.current);
    setEntrees((es) => [{ cle, libelle, reponse: "en_cours" }, ...es]);
    let reponse: ReponseDiagnostic;
    try {
      reponse = await appel();
    } catch {
      reponse = { ok: false, message: "Envoi impossible. Vérifie ta connexion et réessaie." };
    }
    setEntrees((es) => es.map((e) => (e.cle === cle ? { ...e, reponse } : e)));
    if (type === "activites" && reponse.ok) {
      const premier = reponse.resultats[0];
      if (premier?.corps.type === "json") setActivites(activitesDeLaListe(premier.corps.valeur));
    }
    setOccupe(false);
  }

  function parType(type: TypeDiagnostic) {
    void lancer(
      type === "fit" ? `${POINTS_ACCES.fit.libelle} (activité ${idActivite.trim()})` : POINTS_ACCES[type].libelle,
      () => appelDiagnostic(type, type === "fit" ? idActivite : undefined),
      type,
    );
  }

  function parAdresse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void lancer(`Adresse : ${adresse.trim()}`, () => appelAdresse(adresse));
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3" aria-labelledby="titre-types">
        <h2 id="titre-types" className="text-lg font-semibold">
          Par type de données
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {TYPES_DIAGNOSTIC.filter((t) => t !== "fit").map((t) => (
            <li key={t}>
              <Button
                variant="outline"
                size="lg"
                className="h-auto min-h-11 w-full flex-col items-start gap-0 py-2 text-left whitespace-normal"
                disabled={occupe}
                onClick={() => parType(t)}
              >
                <span className="font-medium">{POINTS_ACCES[t].libelle}</span>
                <span className="text-xs font-normal text-muted-foreground">{POINTS_ACCES[t].description}</span>
              </Button>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 rounded-md border p-3">
          <label htmlFor="id-activite" className="text-sm font-medium">
            {POINTS_ACCES.fit.libelle} : identifiant d&apos;activité Garmin
          </label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="id-activite"
              inputMode="numeric"
              placeholder="ex. 21458963210"
              value={idActivite}
              onChange={(e) => setIdActivite(e.target.value)}
              className="w-auto flex-1"
            />
            <Button size="lg" className="min-h-11" disabled={occupe || !idActivite.trim()} onClick={() => parType("fit")}>
              Télécharger le .FIT
            </Button>
          </div>
          {activites.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Activités trouvées">
              {activites.map((a) => (
                <li key={a.id}>
                  <Button variant="secondary" size="sm" onClick={() => setIdActivite(a.id)}>
                    {a.debut ? `${a.debut.slice(0, 16)} · ` : ""}
                    {a.nom}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              Lance d&apos;abord « Activités (3 jours) » pour choisir une activité dans la liste.
            </p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="titre-adresse">
        <h2 id="titre-adresse" className="text-lg font-semibold">
          Adresse à la main
        </h2>
        <form onSubmit={parAdresse} className="flex flex-wrap gap-2">
          <Input
            aria-labelledby="titre-adresse"
            placeholder="/sleep-service/sleep/dailySleep?date=2026-12-01"
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            className="w-auto flex-1 font-mono text-sm"
          />
          <Button type="submit" size="lg" className="min-h-11" disabled={occupe || !adresse.trim()}>
            Appeler (GET)
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">
          Chemin ou adresse complète sur personal.connectapi.garmin.com seulement.
        </p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="titre-resultats" aria-live="polite">
        <h2 id="titre-resultats" className="text-lg font-semibold">
          Résultats
        </h2>
        {entrees.length === 0 && <p className="text-sm text-muted-foreground">Aucun appel pour l&apos;instant.</p>}
        {entrees.map((e) => (
          <article key={e.cle} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{e.libelle}</h3>
            {e.reponse === "en_cours" ? (
              <p className="text-sm text-muted-foreground">Appel en cours…</p>
            ) : e.reponse.ok ? (
              e.reponse.resultats.map((r, i) => <Resultat key={i} r={r} />)
            ) : (
              <p className="text-sm font-medium text-destructive">{e.reponse.message}</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
