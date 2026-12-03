import { Suspense } from "react";
import { BlocAujourdhui } from "@/components/tableau-de-bord/aujourdhui";
import { BlocEnChargement } from "@/components/tableau-de-bord/bloc";
import { BlocChargeSemaine } from "@/components/tableau-de-bord/charge-semaine";
import { BlocCoursesSynchro } from "@/components/tableau-de-bord/courses-synchro";
import { BlocForme } from "@/components/tableau-de-bord/forme";
import { BlocHuitSemaines } from "@/components/tableau-de-bord/huit-semaines";
import { BlocVolumeSemaine } from "@/components/tableau-de-bord/volume-semaine";
import { BlocZonesSemaine } from "@/components/tableau-de-bord/zones-semaine";

const LARGE = "md:col-span-2";

/**
 * Tableau de bord. Mobile : une colonne, dans l'ordre des blocs. Ordinateur :
 * 2 colonnes, puis 3. Chaque bloc se charge à part (une fonction serveur par
 * bloc, affichage progressif) : un bloc lent ne retient pas les autres.
 */
export default function TableauDeBord() {
  return (
    <main className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-4 px-4 py-6 sm:py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">L&apos;app mesure et signale. Tu décides.</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Suspense fallback={<BlocEnChargement titre="Aujourd'hui" />}>
          <BlocAujourdhui />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Forme, fatigue, fraîcheur" className={LARGE} hauteur="h-96" />}>
          <BlocForme className={LARGE} />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Charge de la semaine" hauteur="h-48" />}>
          <BlocChargeSemaine />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Volume de la semaine" hauteur="h-48" />}>
          <BlocVolumeSemaine />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Temps par zone" />}>
          <BlocZonesSemaine />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Les 8 dernières semaines" className={LARGE} hauteur="h-96" />}>
          <BlocHuitSemaines className={LARGE} />
        </Suspense>
        <Suspense fallback={<BlocEnChargement titre="Courses et synchro" hauteur="h-48" />}>
          <BlocCoursesSynchro />
        </Suspense>
      </div>
    </main>
  );
}
