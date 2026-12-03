import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LARGEUR_AXE_Y, MARGE_DROITE, ProfilRealise, TITRES_MESURE } from "@/components/comparaison/profil-realise";
import { GraphiqueSeance } from "@/components/seances/graphique-seance";
import { PastilleZone } from "@/components/theme/pastille-zone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { chargeCourte, texteChargePrevue, texteChargeRealisee } from "@/lib/charge/affichage";
import { dateLocale } from "@/lib/dates";
import { libelleSport } from "@/lib/fit/sport";
import { formaterDenivele, formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";
import { texteLiaison } from "@/lib/liaison/options";
import { lireComparaison } from "@/lib/liaison/comparaison.server";
import {
  ecart,
  formaterEcartCharge,
  formaterEcartDenivele,
  formaterEcartDistance,
  formaterEcartDuree,
} from "@/lib/metrics/comparaison";
import { varZone } from "@/lib/theme/palette";

export const metadata: Metadata = { title: "Prévu et réalisé · App d'entraînement" };

const UNITE_ZONES = { fc: "FC", allure: "allure", puissance: "puissance" } as const;

function Barre({ secondes, max, zone }: { secondes: number | null; max: number; zone: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-muted">
        {secondes !== null && max > 0 && (
          <div className="h-2 rounded-full" style={{ width: `${(secondes / max) * 100}%`, background: varZone(zone) }} />
        )}
      </div>
      <span className="w-16 text-right text-xs tabular-nums">{secondes === null ? "—" : formaterDuree(secondes)}</span>
    </div>
  );
}

/**
 * Prévu et réalisé côte à côte pour une activité liée à sa séance prévue.
 * Des nombres et les couleurs des zones seulement : aucune couleur, bordure,
 * icône ni mot de conformité.
 */
export default async function PageComparaison({ params }: PageProps<"/calendrier/comparaison/[id]">) {
  const { id } = await params;
  const donnees = await lireComparaison(id);
  if (!donnees) notFound();
  const { activite: a, comparaison: c } = donnees;
  const jour = dateLocale(a.debut);
  const retour = `/calendrier?date=${jour}`;

  const entete = (
    <header className="flex flex-col gap-1">
      <Link href={retour} className="text-sm text-muted-foreground hover:text-foreground">
        ← Calendrier
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Prévu et réalisé</h1>
      <p className="text-sm text-muted-foreground">
        <Link href={`/activites/${a.id}`} className="underline-offset-4 hover:text-foreground hover:underline">
          {libelleSport(a.sport, a.sousSport)}, {jour} à {formaterHeure(a.debut)}
        </Link>
        {c && (
          <>
            {" · "}
            <Link href={`/calendrier/seance/${c.seance.id}`} className="underline-offset-4 hover:text-foreground hover:underline">
              {c.seance.titre}, prévue le {c.seance.date}
            </Link>
            {` · ${texteLiaison(a.liaison)}`}
          </>
        )}
      </p>
    </header>
  );

  if (!c) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
        {entete}
        <p className="text-sm text-muted-foreground">
          Cette activité n&apos;est liée à aucune séance prévue. On peut la relier depuis{" "}
          <Link href={`/activites/${a.id}`} className="underline underline-offset-4">
            son détail
          </Link>
          .
        </p>
      </main>
    );
  }

  const chargeReelle = a.methodeCharge === null || a.methodeCharge === "inconnue" ? null : a.charge;
  const chargePrevue = c.prevu.charge.partielle ? null : c.prevu.charge.charge;
  const lignes: { titre: string; prevu: string; realise: string; ecart: string }[] = [
    {
      titre: "Durée",
      prevu: c.prevu.dureeS === null ? "—" : formaterDuree(c.prevu.dureeS),
      realise: formaterDuree(a.dureeS),
      ecart: formaterEcartDuree(ecart(c.prevu.dureeS, a.dureeS)),
    },
    {
      titre: "Distance",
      prevu: formaterDistance(c.prevu.distanceM),
      realise: formaterDistance(a.distanceM),
      ecart: formaterEcartDistance(ecart(c.prevu.distanceM, a.distanceM)),
    },
    {
      titre: "D+",
      prevu: formaterDenivele(c.prevu.deniveleM),
      realise: formaterDenivele(a.deniveleM),
      ecart: formaterEcartDenivele(ecart(c.prevu.deniveleM, a.deniveleM)),
    },
    {
      titre: "Charge",
      prevu: texteChargePrevue(c.prevu.charge),
      realise: texteChargeRealisee({ charge: a.charge, methode: a.methodeCharge }),
      ecart: formaterEcartCharge(ecart(chargePrevue, chargeReelle)),
    },
  ];

  const maxZone = Math.max(0, ...c.zones.flatMap((z) => [z.prevuS ?? 0, z.realiseS ?? 0]));
  const aucunRealise = c.zones.every((z) => z.realiseS === null);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      {entete}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Valeurs</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">
                  <span className="sr-only">Mesure</span>
                </th>
                <th className="py-1 text-right font-medium">Prévu</th>
                <th className="py-1 text-right font-medium">Réalisé</th>
                <th className="py-1 text-right font-medium">Écart</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.titre} className="border-t">
                  <th scope="row" className="py-1.5 text-left font-medium">
                    {l.titre}
                  </th>
                  <td className="py-1.5 text-right tabular-nums">{l.prevu}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.realise}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.ecart}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            Écart = réalisé − prévu. Charge en unité TSS (1 h au seuil = 100), estimée pour le prévu
            {c.prevu.charge.partielle && chargeReelle !== null
              ? ` ; la charge prévue est un minimum (≥ ${chargeCourte(c.prevu.charge.charge)}), donc sans écart`
              : ""}
            .
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Temps par zone ({UNITE_ZONES[c.typeZones]})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="w-14 py-1 font-medium">Zone</th>
                <th className="py-1 font-medium">Prévu</th>
                <th className="py-1 pl-3 font-medium">Réalisé</th>
              </tr>
            </thead>
            <tbody>
              {c.zones.map((z) => (
                <tr key={z.numero}>
                  <td className="py-1 font-medium">
                    <PastilleZone zone={z.numero} />
                  </td>
                  <td className="py-1">
                    <Barre secondes={z.prevuS} max={maxZone} zone={z.numero} />
                  </td>
                  <td className="py-1 pl-3">
                    <Barre secondes={z.realiseS} max={maxZone} zone={z.numero} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            {c.zonesPrevues
              ? `Zones ${UNITE_ZONES[c.typeZones]} : celles des cibles de la séance (prévu : zones à la date prévue; réalisé : zones à la date de l'activité).`
              : "La séance n'a pas de cible de zone : seul le réalisé (zones FC) est affiché."}
            {aucunRealise && " Réalisé : aucun flux ou aucune zone pour cette mesure."}
          </p>
        </CardContent>
      </Card>

      {c.profil && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Profil : prévu et {TITRES_MESURE[c.profil.mesure]} réalisée</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div style={{ paddingLeft: LARGEUR_AXE_Y, paddingRight: MARGE_DROITE }}>
              <GraphiqueSeance barres={c.profil.barres} dureeAxeS={c.profil.axeS} />
            </div>
            <ProfilRealise points={c.profil.points} mesure={c.profil.mesure} axeS={c.profil.axeS} />
            <p className="text-xs text-muted-foreground">
              Même axe du temps (h:mm, temps en mouvement, pauses retirées). Barres : étapes prévues (hauteur =
              intensité, couleur = zone, détail en info-bulle). Courbe : moyenne sur 30 s.
            </p>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
