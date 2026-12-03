"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Repeat } from "lucide-react";
import { ChampValeur } from "@/components/seances/champ-valeur";
import { EditeurCible, EditeurElements, SELECT, nouvelleEtape } from "@/components/seances/editeur-etapes";
import { GraphiqueSeance } from "@/components/seances/graphique-seance";
import { PastilleType } from "@/components/theme/pastille-type";
import { PastilleZone } from "@/components/theme/pastille-zone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LIBELLES_SOUS_SPORT, LIBELLES_SPORT, SPORTS_ACTIVITE, type SousSport, type SportActivite } from "@/lib/fit/sport";
import { formaterDenivele } from "@/lib/format";
import { estimerSeance } from "@/lib/metrics/seance-estimee";
import { NUMEROS_ZONE } from "@/lib/metrics/zones";
import {
  enregistrerModele,
  enregistrerSeancePrevue,
  supprimerModele,
  supprimerSeancePrevue,
  zonesPour,
  type Resultat,
} from "@/lib/seances/actions";
import {
  formaterDistanceSaisie,
  formaterDureeCourte,
  formaterDureeSaisie,
  lireDistance,
  lireDuree,
  lireEntier,
} from "@/lib/seances/saisie";
import { LIMITES } from "@/lib/seances/structure";
import type { DonneesSeance } from "@/lib/seances/types";
import type { ZonesParType } from "@/lib/seuils/types";
import { LIBELLES_TYPE, TYPES_SEANCE, varSport, type TypeSeance } from "@/lib/theme/palette";

/** Sous-sports proposés pour chaque sport. */
const SOUS_SPORTS_DE: Partial<Record<SportActivite, SousSport[]>> = {
  course: ["tapis", "virtuel"],
  home_trainer: ["virtuel"],
  natation: ["piscine", "eau_libre"],
};

const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export interface ProprietesEditeur {
  mode: "prevue" | "modele";
  id: string | null;
  initial: DonneesSeance;
  zonesInitiales: ZonesParType | null;
  /** Où revenir après l'enregistrement ou la suppression. */
  retour: string;
  /** Date utilisée pour les zones d'un modèle (aujourd'hui). */
  aujourdhui: string;
}

/**
 * Éditeur d'une séance prévue ou d'une séance type : titre, sport, type, date
 * (ou étiquettes), notes, étapes structurées et blocs répétés, profil en barres
 * et estimation en direct (durée, distance, temps par zone) avec les zones en
 * vigueur. Rien n'est proposé ni généré : l'éditeur part de ce que Philippe saisit.
 */
export function EditeurSeance({ mode, id, initial, zonesInitiales, retour, aujourdhui }: ProprietesEditeur) {
  const router = useRouter();
  const [d, setD] = useState<DonneesSeance>(initial);
  const [zones, setZones] = useState<ZonesParType | null>(zonesInitiales);
  const [tagsTexte, setTagsTexte] = useState(initial.tags.join(", "));
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [enCours, demarrer] = useTransition();

  const dateZones = mode === "prevue" ? (d.date ?? aujourdhui) : aujourdhui;
  const cleZones = `${initial.sport}|${mode === "prevue" ? (initial.date ?? aujourdhui) : aujourdhui}`;
  // Zones en vigueur au sport et à la date choisis (recharge quand l'un change).
  useEffect(() => {
    if (`${d.sport}|${dateZones}` === cleZones) return;
    let annule = false;
    zonesPour(d.sport, dateZones)
      .then((z) => !annule && setZones(z))
      .catch(() => !annule && setZones(null));
    return () => {
      annule = true;
    };
  }, [d.sport, dateZones, cleZones]);

  const elements = d.structure.elements;
  const simple = elements.length === 0;
  const est = useMemo(() => estimerSeance(d.structure, zones, d), [d, zones]);
  const changer = (p: Partial<DonneesSeance>) => setD((x) => ({ ...x, ...p }));
  const changerElements = (e: typeof elements) => changer({ structure: { ...d.structure, elements: e } });

  const donneesAEnvoyer = (): DonneesSeance => ({
    ...d,
    tags: tagsTexte.split(",").map((t) => t.trim()).filter(Boolean),
  });

  const apres = (r: Resultat, succes: string, naviguer: boolean) => {
    if (!r.ok) {
      setMessage({ texte: r.message, erreur: true });
      return;
    }
    setMessage({ texte: succes, erreur: false });
    if (naviguer) {
      router.push(retour);
    }
  };

  const enregistrer = () =>
    demarrer(async () => {
      const r =
        mode === "prevue"
          ? await enregistrerSeancePrevue(id, donneesAEnvoyer())
          : await enregistrerModele(id, donneesAEnvoyer());
      apres(r, "Séance enregistrée.", true);
    });

  const enregistrerCommeModele = () =>
    demarrer(async () => {
      const r = await enregistrerModele(null, donneesAEnvoyer());
      apres(r, "Séance ajoutée à la bibliothèque de séances types.", false);
    });

  const supprimer = () => {
    if (!id || !window.confirm(mode === "prevue" ? "Supprimer cette séance prévue ?" : "Supprimer cette séance type ?")) return;
    demarrer(async () => {
      const r = mode === "prevue" ? await supprimerSeancePrevue(id) : await supprimerModele(id);
      apres(r, "Séance supprimée.", true);
    });
  };

  const sousSports = SOUS_SPORTS_DE[d.sport] ?? [];

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        enregistrer();
      }}
    >
      <Card style={{ borderTop: `4px solid ${varSport(d.sport)}` }}>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            {mode === "prevue" ? "Titre" : "Nom"}
            <Input
              value={d.titre}
              required
              maxLength={200}
              onChange={(e) => changer({ titre: e.currentTarget.value })}
              placeholder="ex. 5 × 4 min Z4"
              className="h-10"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Sport
            <select
              className={SELECT}
              value={d.sport}
              onChange={(e) => {
                const sport = e.currentTarget.value as SportActivite;
                changer({ sport, sousSport: SOUS_SPORTS_DE[sport]?.includes(d.sousSport as SousSport) ? d.sousSport : null });
              }}
            >
              {SPORTS_ACTIVITE.map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_SPORT[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Précision
            <select
              className={SELECT}
              value={d.sousSport ?? ""}
              disabled={sousSports.length === 0}
              onChange={(e) => changer({ sousSport: (e.currentTarget.value || null) as SousSport | null })}
            >
              <option value="">—</option>
              {sousSports.map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_SOUS_SPORT[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            <span className="inline-flex items-center gap-2">
              Type <PastilleType type={d.type} compact />
            </span>
            <select
              className={SELECT}
              value={d.type ?? ""}
              onChange={(e) => changer({ type: (e.currentTarget.value || null) as TypeSeance | null })}
            >
              <option value="">Aucun</option>
              {TYPES_SEANCE.map((t) => (
                <option key={t} value={t}>
                  {LIBELLES_TYPE[t]}
                  {t === "competition" ? " ★" : ""}
                </option>
              ))}
            </select>
          </label>
          {mode === "prevue" ? (
            <label className="flex flex-col gap-1 text-sm font-medium">
              Date
              <Input
                type="date"
                required
                value={d.date ?? ""}
                onChange={(e) => changer({ date: e.currentTarget.value || null })}
                className="h-10"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-sm font-medium">
              Étiquettes
              <Input
                value={tagsTexte}
                onChange={(e) => setTagsTexte(e.currentTarget.value)}
                placeholder="ex. intervalles, piste"
                className="h-10"
              />
              <span className="text-xs font-normal text-muted-foreground">Séparées par des virgules.</span>
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Notes
            <textarea
              value={d.notes ?? ""}
              maxLength={5000}
              rows={3}
              onChange={(e) => changer({ notes: e.currentTarget.value })}
              placeholder="Description libre de la séance"
              className="rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Étapes</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {simple ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Séance simple, sans étapes (ex. « Sortie longue 2 h Z2 ») : indique la durée ou la distance, et une cible
                si tu veux. Ou ajoute des étapes ci-dessous.
              </p>
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Durée
                  <ChampValeur
                    valeur={d.dureeS}
                    lire={lireDuree}
                    formater={formaterDureeSaisie}
                    onChange={(dureeS) => changer({ dureeS })}
                    vide
                    className="w-28"
                    placeholder="ex. 2 h"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Distance (km)
                  <ChampValeur
                    valeur={d.distanceM}
                    lire={lireDistance}
                    formater={formaterDistanceSaisie}
                    onChange={(distanceM) => changer({ distanceM })}
                    vide
                    className="w-28"
                    inputMode="decimal"
                  />
                </label>
                <div className="flex flex-col gap-1 text-sm font-medium">
                  Cible
                  <EditeurCible
                    cible={d.structure.cible ?? null}
                    onChange={(cible) => changer({ structure: { ...d.structure, cible } })}
                    zones={zones}
                    prefixe="Séance"
                  />
                </div>
              </div>
            </div>
          ) : (
            <EditeurElements elements={elements} onChange={changerElements} zones={zones} />
          )}

          {elements.length < LIMITES.elements && (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["echauffement", "+ Échauffement", 900, 1],
                  ["effort", "+ Effort", 600, 3],
                  ["recuperation", "+ Récupération", 120, 1],
                  ["retour_au_calme", "+ Retour au calme", 600, 1],
                ] as const
              ).map(([genre, libelle, s, zone]) => (
                <Button
                  key={genre}
                  type="button"
                  variant="outline"
                  size="lg"
                  className="min-h-11"
                  onClick={() => changerElements([...elements, nouvelleEtape(genre, s, { type: "fc", mode: "zone", zone })])}
                >
                  {libelle}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="min-h-11"
                onClick={() =>
                  changerElements([
                    ...elements,
                    {
                      genre: "repetition",
                      repetitions: 5,
                      etapes: [
                        nouvelleEtape("effort", 240, { type: "fc", mode: "zone", zone: 4 }),
                        nouvelleEtape("recuperation", 120, { type: "fc", mode: "zone", zone: 1 }),
                      ],
                    },
                  ])
                }
              >
                <Repeat aria-hidden /> Bloc répété
              </Button>
            </div>
          )}

          <label className="flex w-fit flex-col gap-1 text-sm font-medium">
            D+ prévu (m)
            <ChampValeur
              valeur={d.deniveleM}
              lire={lireEntier}
              formater={String}
              onChange={(deniveleM) => changer({ deniveleM })}
              vide
              className="w-28"
              inputMode="numeric"
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profil et estimation</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <GraphiqueSeance barres={est.barres} />
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Durée</dt>
              <dd className="font-medium tabular-nums">
                {est.dureeS > 0 ? `${est.dureeComplete ? "" : "≥ "}${formaterDureeCourte(est.dureeS)}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Distance</dt>
              <dd className="font-medium tabular-nums">
                {est.distanceM > 0 ? `${est.distanceComplete ? "" : "≥ "}${km.format(est.distanceM / 1000)} km` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">D+</dt>
              <dd className="font-medium tabular-nums">{formaterDenivele(d.deniveleM)}</dd>
            </div>
          </dl>
          {(!est.dureeComplete || !est.distanceComplete) && est.barres.length > 0 && (
            <p className="text-xs text-muted-foreground">
              « ≥ » : certaines étapes n&apos;ont pas de vitesse connue (sans cible d&apos;allure, ou sport sans zones
              d&apos;allure). Leur {est.dureeComplete ? "distance" : "durée"} n&apos;est pas estimée.
            </p>
          )}
          <table className="w-full max-w-sm text-sm">
            <caption className="sr-only">Temps estimé par zone</caption>
            <tbody>
              {NUMEROS_ZONE.map((n) => (
                <tr key={n} className="border-t">
                  <th scope="row" className="py-1 text-left font-normal">
                    <PastilleZone zone={n} />
                  </th>
                  <td className="py-1 text-right tabular-nums">
                    {est.tempsParZone[n] > 0 ? formaterDureeCourte(est.tempsParZone[n]) : "—"}
                  </td>
                </tr>
              ))}
              <tr className="border-t">
                <th scope="row" className="py-1 text-left font-normal text-muted-foreground">
                  Sans cible
                </th>
                <td className="py-1 text-right tabular-nums">{est.sansZone > 0 ? formaterDureeCourte(est.sansZone) : "—"}</td>
              </tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            {zones
              ? `Zones en vigueur le ${dateZones}. Une cible FC ou puissance en course prend la vitesse de la zone d'allure du même numéro.`
              : "Aucune zone pour ce sport à cette date : temps par zone non estimé."}
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" className="min-h-11 px-4" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
        {mode === "prevue" && (
          <Button type="button" variant="outline" size="lg" className="min-h-11" disabled={enCours} onClick={enregistrerCommeModele}>
            Enregistrer comme modèle
          </Button>
        )}
        <Button type="button" variant="ghost" size="lg" className="min-h-11" onClick={() => router.push(retour)}>
          Annuler
        </Button>
        {id && (
          <Button type="button" variant="destructive" size="lg" className="min-h-11 sm:ml-auto" disabled={enCours} onClick={supprimer}>
            Supprimer
          </Button>
        )}
      </div>
      <p aria-live="polite" className="text-sm">
        {message && <span className={message.erreur ? "text-destructive" : undefined}>{message.texte}</span>}
      </p>
    </form>
  );
}
