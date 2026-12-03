import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { PastilleType } from "@/components/theme/pastille-type";
import { buttonVariants } from "@/components/ui/button";
import { lireActivites } from "@/lib/activites/lecture";
import { dateLocale } from "@/lib/dates";
import { libelleSport } from "@/lib/fit/sport";
import { formaterDenivele, formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";

export const metadata: Metadata = { title: "Activités · App d'entraînement" };

export default async function Activites() {
  const activites = await lireActivites();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Activités</h1>
          <p className="text-sm text-muted-foreground">
            {activites.length === 0
              ? "Aucune activité pour le moment."
              : `${activites.length} activité${activites.length > 1 ? "s" : ""}, la plus récente en haut.`}
          </p>
        </div>
        <Link href="/import" className={cn(buttonVariants({ size: "lg" }), "min-h-11 px-4")}>
          Importer des .FIT
        </Link>
      </header>

      {activites.length > 0 && (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Sport</th>
                <th className="px-3 py-2 text-right font-medium">Durée</th>
                <th className="px-3 py-2 text-right font-medium">Distance</th>
                <th className="px-3 py-2 text-right font-medium">D+</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {activites.map((a) => (
                <tr key={a.id} className="hover:bg-muted/40">
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Link
                      href={`/activites/${a.id}`}
                      className="flex min-h-8 flex-col font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {dateLocale(a.debut)}
                      <span className="text-xs font-normal text-muted-foreground">
                        {formaterHeure(a.debut)}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex flex-wrap items-center gap-x-2">
                      {libelleSport(a.sport, a.sousSport)}
                      <PastilleType type={a.type} compact />
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formaterDuree(a.dureeS)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                    {formaterDistance(a.distanceM)}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                    {formaterDenivele(a.deniveleM)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
