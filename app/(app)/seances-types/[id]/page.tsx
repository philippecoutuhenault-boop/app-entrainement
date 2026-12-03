import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditeurSeance } from "@/components/seances/editeur";
import { aujourdhui } from "@/lib/dates";
import { lireModele, lireZonesSeance } from "@/lib/seances/lecture";
import { donneesDeModele } from "@/lib/seances/types";

export const metadata: Metadata = { title: "Séance type · App d'entraînement" };

export default async function Modele({ params }: PageProps<"/seances-types/[id]">) {
  const { id } = await params;
  const modele = await lireModele(id);
  if (!modele) notFound();
  const jour = aujourdhui();
  const zones = await lireZonesSeance(modele.sport, jour);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href="/seances-types" className="text-sm text-muted-foreground hover:text-foreground">
          ← Séances types
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{modele.nom}</h1>
        <p className="text-sm text-muted-foreground">
          Séance type. Durée et distance estimées avec les zones en vigueur aujourd&apos;hui, puis à la date de chaque
          séance prévue.
        </p>
      </header>
      <EditeurSeance mode="modele" id={modele.id} initial={donneesDeModele(modele)} zonesInitiales={zones} retour="/seances-types" aujourdhui={jour} />
    </main>
  );
}
