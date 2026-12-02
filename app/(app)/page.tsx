import Link from "next/link";
import { AvertissementCle } from "@/components/garmin/avertissement-cle";
import { BoutonSynchro } from "@/components/garmin/bouton-synchro";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { libelleCompteARebours, libelleDateCourse } from "@/lib/courses/compte-a-rebours";
import { lireCoursesAVenir } from "@/lib/courses/lecture";
import { aujourdhui, debutSemaine } from "@/lib/dates";
import { LIBELLES_SPORT } from "@/lib/fit/sport";
import { formaterDenivele } from "@/lib/format";
import { lireExpirationCle } from "@/lib/garmin/cle";
import { formaterMoment, LIBELLES_STATUT, resumeSynchro, statutSynchro } from "@/lib/garmin/etat-synchro";
import { libelleEtatImport, pourcentImport, STATUTS_A_REPRENDRE } from "@/lib/garmin/import-historique";
import { lireImportHistorique } from "@/lib/garmin/import-historique.server";
import { lireDerniereSynchro } from "@/lib/garmin/synchro.server";
import { formaterHeures, type Totaux } from "@/lib/metrics/statistiques";
import { lireActivitesStat } from "@/lib/statistiques/lecture";
import { semaineEnCours } from "@/lib/statistiques/semaine";

const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function LigneTotaux({ libelle, t, fort = false }: { libelle: string; t: Totaux; fort?: boolean }) {
  return (
    <tr className={fort ? "border-t font-medium" : undefined}>
      <th scope="row" className="py-1.5 pr-2 text-left font-[inherit]">
        {libelle}
      </th>
      <td className="py-1.5 pl-2 text-right tabular-nums">{formaterHeures(t.dureeS)} h</td>
      <td className="py-1.5 pl-2 text-right tabular-nums">{km.format(t.distanceM / 1000)} km</td>
      <td className="py-1.5 pl-2 text-right tabular-nums">{formaterDenivele(t.deniveleM)}</td>
    </tr>
  );
}

export default async function Accueil() {
  const [{ etat: etatCle }, synchro, importHistorique] = await Promise.all([
    lireExpirationCle(),
    lireDerniereSynchro(),
    lireImportHistorique(),
  ]);
  const jour = aujourdhui();
  const [activites, courses] = await Promise.all([lireActivitesStat(debutSemaine(jour)), lireCoursesAVenir(jour)]);
  const semaine = semaineEnCours(activites, jour);
  const statut = synchro ? statutSynchro(synchro) : null;
  const importActif = importHistorique && STATUTS_A_REPRENDRE.includes(importHistorique.statut);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">L&apos;app mesure et signale. Tu décides.</p>
      </header>

      <AvertissementCle etat={etatCle} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cette semaine</CardTitle>
          <CardDescription>
            Du lundi {semaine.debut} au dimanche {semaine.fin}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {semaine.total.nbActivites === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune activité cette semaine.</p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">Heures, km et D+ de la semaine par sport</caption>
              <tbody>
                {semaine.parSport.map((p) => (
                  <LigneTotaux key={p.sport} libelle={LIBELLES_SPORT[p.sport]} t={p.totaux} />
                ))}
                <LigneTotaux libelle="Total" t={semaine.total} fort />
              </tbody>
            </table>
          )}
          <Link href="/statistiques" className="mt-3 inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline">
            Toutes les statistiques
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Courses</CardTitle>
        </CardHeader>
        <CardContent>
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune course à venir.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {courses.map((c) => (
                <li key={`${c.nom}-${c.date}`} className="flex items-start justify-between gap-3 py-2">
                  <div className="flex flex-col">
                    <span className="font-medium">{c.nom}</span>
                    <span className="text-sm text-muted-foreground">
                      {libelleDateCourse(c)}
                      {c.objectif ? ` · ${c.objectif}` : ""}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant={c.priorite === "A" ? "default" : "outline"}>Priorité {c.priorite}</Badge>
                    <span className="text-sm tabular-nums">{libelleCompteARebours(c.date, jour)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Synchro Garmin</CardTitle>
          <CardDescription>
            {synchro
              ? `Dernière synchro : ${formaterMoment(synchro.debut)} (${synchro.declencheur === "cron" ? "automatique" : "manuelle"}).`
              : "Aucune synchro pour le moment. Elle a lieu chaque matin vers 6 h (7 h l'été)."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {synchro && statut && (
            <p className={statut === "ok" ? "text-sm" : "text-sm text-destructive"}>
              {LIBELLES_STATUT[statut]} · {resumeSynchro(synchro)}
            </p>
          )}
          {importHistorique && importActif && (
            <p className="text-sm">
              Import de l&apos;historique : {pourcentImport(importHistorique)} % · {libelleEtatImport(importHistorique)}{" "}
              <Link href="/parametres#garmin" className="underline-offset-4 hover:underline">
                Voir
              </Link>
            </p>
          )}
          <BoutonSynchro />
        </CardContent>
      </Card>
    </main>
  );
}
