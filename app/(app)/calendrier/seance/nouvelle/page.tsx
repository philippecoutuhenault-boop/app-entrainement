import type { Metadata } from "next";
import Link from "next/link";
import { EditeurSeance } from "@/components/seances/editeur";
import { aujourdhui, estDateValide } from "@/lib/dates";
import { lireModele, lireZonesSeance } from "@/lib/seances/lecture";
import { donneesDeModele, donneesVides } from "@/lib/seances/types";

export const metadata: Metadata = { title: "Nouvelle séance · App d'entraînement" };

export default async function NouvelleSeance({ searchParams }: PageProps<"/calendrier/seance/nouvelle">) {
  const params = await searchParams;
  const jour = aujourdhui();
  const date = typeof params.date === "string" && estDateValide(params.date) ? params.date : jour;
  const modele = typeof params.modele === "string" ? await lireModele(params.modele) : null;
  const initial = modele ? { ...donneesDeModele(modele, date), tags: [] } : donneesVides(date);
  const zones = await lireZonesSeance(initial.sport, date);
  const retour = `/calendrier?date=${date}`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href={retour} className="text-sm text-muted-foreground hover:text-foreground">
          ← Calendrier
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nouvelle séance</h1>
        {modele && <p className="text-sm text-muted-foreground">À partir de la séance type « {modele.nom} ».</p>}
      </header>
      <EditeurSeance mode="prevue" id={null} initial={initial} zonesInitiales={zones} retour={retour} aujourdhui={jour} />
    </main>
  );
}
