import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { HistogrammeZones, type PointZones } from "@/components/statistiques/histogramme-zones";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { aujourdhui } from "@/lib/dates";
import { LIBELLES_SPORT, SPORTS_ACTIVITE } from "@/lib/fit/sport";
import { formaterDenivele } from "@/lib/format";
import {
  agreger,
  formaterHeures,
  GRANULARITES,
  libellePeriode,
  sommer,
  totauxDe,
  type Totaux,
} from "@/lib/metrics/statistiques";
import { NUMEROS_ZONE } from "@/lib/metrics/zones";
import {
  debutDouzeSemaines,
  debutVue,
  hrefFiltres,
  LIBELLES_GRANULARITE,
  lireFiltres,
  NB_MOIS,
  NB_SEMAINES,
  type Filtres,
} from "@/lib/statistiques/filtres";
import { lireActivitesStat } from "@/lib/statistiques/lecture";

export const metadata: Metadata = { title: "Statistiques · App d'entraînement" };

const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Temps compact pour les colonnes de zones, ex. « 2:05 » (h:mm); « — » si nul. */
function hm(secondes: number): string {
  if (secondes <= 0) return "—";
  const min = Math.round(secondes / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

function Puce({ href, actif, children }: { href: string; actif: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center rounded-full border px-3 text-sm",
        actif ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </Link>
  );
}

function Cellules({ t }: { t: Totaux }) {
  return (
    <>
      <td className="px-3 py-2 text-right tabular-nums">{formaterHeures(t.dureeS)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{km.format(t.distanceM / 1000)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{formaterDenivele(t.deniveleM)}</td>
      {NUMEROS_ZONE.map((n) => (
        <td key={n} className="px-3 py-2 text-right tabular-nums">
          {hm(t.zones[n])}
        </td>
      ))}
    </>
  );
}

export default async function Statistiques({ searchParams }: PageProps<"/statistiques">) {
  const filtres: Filtres = lireFiltres(await searchParams);
  const jour = aujourdhui();
  const debut = debutVue(filtres.granularite, jour);
  const debutGraphique = debutDouzeSemaines(jour);
  // Le graphique couvre toujours 12 semaines : on lit depuis le plus ancien des deux débuts.
  const lecture = debut === null ? null : debut < debutGraphique ? debut : debutGraphique;
  const activites = await lireActivitesStat(lecture);

  const lignes = agreger(
    activites,
    filtres.granularite,
    debut === null ? undefined : { debut, fin: jour },
  ).map((l) => ({ cle: l.cle, totaux: totauxDe(l, filtres.sport) }));
  const total = sommer(lignes.map((l) => l.totaux));

  const semaines: PointZones[] = agreger(activites, "semaine", { debut: debutGraphique, fin: jour })
    .reverse()
    .map((l) => {
      const z = totauxDe(l, filtres.sport).zones;
      return { semaine: l.cle, z1: z[1] / 3600, z2: z[2] / 3600, z3: z[3] / 3600, z4: z[4] / 3600, z5: z[5] / 3600 };
    });

  const libelleSportChoisi = filtres.sport ? LIBELLES_SPORT[filtres.sport] : "Tous les sports";
  const description =
    filtres.granularite === "semaine"
      ? `${NB_SEMAINES} dernières semaines (du lundi au dimanche)`
      : filtres.granularite === "mois"
        ? `${NB_MOIS} derniers mois`
        : "Toutes les années";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Statistiques</h1>
        <p className="text-sm text-muted-foreground">
          Heures, km, D+ et temps par zone FC. {libelleSportChoisi} · {description}.
        </p>
      </header>

      <nav aria-label="Filtres" className="flex flex-col gap-2">
        <ul className="flex flex-wrap gap-2">
          {GRANULARITES.map((g) => (
            <li key={g}>
              <Puce href={hrefFiltres({ ...filtres, granularite: g })} actif={filtres.granularite === g}>
                {LIBELLES_GRANULARITE[g]}
              </Puce>
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-2">
          <li>
            <Puce href={hrefFiltres({ ...filtres, sport: null })} actif={filtres.sport === null}>
              Tous
            </Puce>
          </li>
          {SPORTS_ACTIVITE.map((s) => (
            <li key={s}>
              <Puce href={hrefFiltres({ ...filtres, sport: s })} actif={filtres.sport === s}>
                {LIBELLES_SPORT[s]}
              </Puce>
            </li>
          ))}
        </ul>
      </nav>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Temps par zone FC, par semaine</CardTitle>
          <CardDescription>
            {libelleSportChoisi}, {NB_SEMAINES} dernières semaines. Z1 en bas, Z5 en haut.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HistogrammeZones donnees={semaines} />
        </CardContent>
      </Card>

      {lignes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune activité pour cette période.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <table className="w-full min-w-[40rem] text-sm">
            <caption className="sr-only">
              {libelleSportChoisi} par {LIBELLES_GRANULARITE[filtres.granularite].toLowerCase()} : heures, km, D+ et
              temps par zone FC (h:mm)
            </caption>
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="sticky left-0 bg-muted px-3 py-2 text-left font-medium">
                  {LIBELLES_GRANULARITE[filtres.granularite]}
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Heures</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">km</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">D+</th>
                {NUMEROS_ZONE.map((n) => (
                  <th key={n} scope="col" className="px-3 py-2 text-right font-medium">
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden className="size-2.5 rounded-sm" style={{ background: `var(--zone-${n})` }} />Z{n}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.cle} className="border-t">
                  <th scope="row" className="sticky left-0 bg-background px-3 py-2 text-left font-normal whitespace-nowrap">
                    {libellePeriode(l.cle, filtres.granularite)}
                  </th>
                  <Cellules t={l.totaux} />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 font-medium">
                <th scope="row" className="sticky left-0 bg-background px-3 py-2 text-left">Total</th>
                <Cellules t={total} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Les zones comptent le temps avec signal FC, selon les zones en vigueur à la date de chaque activité. Le temps
        sans zones (natation, sans signal) est exclu des colonnes Z1 à Z5.
      </p>
    </main>
  );
}
