import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChoixTypeActivite } from "@/components/activites/choix-type";
import { PastilleZone } from "@/components/theme/pastille-zone";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { lignesTempsEnZones } from "@/lib/activites/affichage";
import { lireActivite } from "@/lib/activites/lecture";
import { dateLocale } from "@/lib/dates";
import { libelleSport } from "@/lib/fit/sport";
import { formaterDenivele, formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";
import { varZone } from "@/lib/theme/palette";

export const metadata: Metadata = { title: "Activité · App d'entraînement" };

const SOURCES: Record<string, string> = {
  fit: "fichier .FIT",
  garmin: "Garmin",
  strava: "Strava",
  excel: "carnet Excel",
  manuel: "saisie manuelle",
};

export default async function Activite({ params }: PageProps<"/activites/[id]">) {
  const { id } = await params;
  const a = await lireActivite(id);
  if (!a) notFound();

  const lignes = lignesTempsEnZones(a.tempsParZone, a.zonesFc);
  const estimees = a.zonesFc.some((z) => z.estimee);
  const mesures: [string, string][] = [
    ["Durée", formaterDuree(a.dureeS)],
    ["Temps écoulé", a.dureeEcouleeS === null ? "—" : formaterDuree(a.dureeEcouleeS)],
    ["Distance", formaterDistance(a.distanceM)],
    ["D+", formaterDenivele(a.deniveleM)],
    ["FC moyenne", a.fcMoy === null ? "—" : `${a.fcMoy} bpm`],
    ["FC max", a.fcMax === null ? "—" : `${a.fcMax} bpm`],
    ["Puissance moyenne", a.puissanceMoy === null ? "—" : `${a.puissanceMoy} W`],
    ["Puissance normalisée", a.puissanceNorm === null ? "—" : `${a.puissanceNorm} W`],
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href="/activites" className="text-sm text-muted-foreground hover:text-foreground">
          ← Activités
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{libelleSport(a.sport, a.sousSport)}</h1>
        <p className="text-sm text-muted-foreground">
          {dateLocale(a.debut)} à {formaterHeure(a.debut)} · {SOURCES[a.source] ?? a.source}
        </p>
      </header>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <ChoixTypeActivite id={a.id} type={a.type} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            {mesures.map(([titre, valeur]) => (
              <div key={titre} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{titre}</dt>
                <dd className="text-base font-medium tabular-nums">{valeur}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            Temps en zones FC
            {estimees && <Badge variant="attention">zones estimées</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {lignes === null ? (
            <p className="text-sm text-muted-foreground">
              Aucune zone FC pour cette activité
              {a.sport === "natation" ? " (natation : pas de zones FC)." : "."}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">Zone</th>
                  <th className="py-1 font-medium">FC (bpm)</th>
                  <th className="py-1 text-right font-medium">Durée</th>
                  <th className="w-2/5 py-1 pl-3 font-medium">
                    <span className="sr-only">Part</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.numero}>
                    <td className="py-1 font-medium">
                      <PastilleZone zone={l.numero} />
                    </td>
                    <td className="py-1 tabular-nums">{l.bornes}</td>
                    <td className="py-1 text-right tabular-nums">{formaterDuree(l.secondes)}</td>
                    <td className="py-1 pl-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-muted">
                          <div
                            className="h-2 rounded-full"
                            style={{ width: `${l.pourcent}%`, background: varZone(l.numero) }}
                          />
                        </div>
                        <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
                          {l.pourcent.toLocaleString("fr-CA")} %
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {a.tempsParZone && (
            <p className="text-xs text-muted-foreground">
              Avec signal FC : {formaterDuree(a.tempsParZone.avec_signal)} · sans signal FC (exclu
              des zones) : {formaterDuree(a.tempsParZone.sans_signal)}. Pauses exclues.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
