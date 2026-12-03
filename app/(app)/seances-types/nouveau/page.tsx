import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { EditeurSeance } from "@/components/seances/editeur";
import { aujourdhui } from "@/lib/dates";
import { lireZonesSeance } from "@/lib/seances/lecture";
import { donneesVides } from "@/lib/seances/types";

export const metadata: Metadata = { title: "Nouvelle séance type · App d'entraînement" };

export default async function NouveauModele() {
  await connection(); // rendu à la demande : la date du jour change
  const jour = aujourdhui();
  const initial = donneesVides(null);
  const zones = await lireZonesSeance(initial.sport, jour);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href="/seances-types" className="text-sm text-muted-foreground hover:text-foreground">
          ← Séances types
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nouvelle séance type</h1>
      </header>
      <EditeurSeance mode="modele" id={null} initial={initial} zonesInitiales={zones} retour="/seances-types" aujourdhui={jour} />
    </main>
  );
}
