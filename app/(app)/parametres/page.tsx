import type { Metadata } from "next";
import { SectionSport } from "@/components/parametres/section-sport";
import { lireSeuilsParametres } from "@/lib/seuils/lecture";
import { SPORTS_PARAMETRES } from "@/lib/seuils/validation";

export const metadata: Metadata = { title: "Paramètres · App d'entraînement" };

export default async function Parametres() {
  const { date, parSport } = await lireSeuilsParametres();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Paramètres</h1>
        <p className="text-sm text-muted-foreground">
          Seuils et zones en vigueur le {date}. Un nouveau seuil s&apos;applique à partir de sa
          date d&apos;effet; les anciens restent inchangés.
        </p>
      </header>

      {SPORTS_PARAMETRES.map((sport) => (
        <SectionSport key={sport} sport={sport} donnees={parSport[sport]} date={date} />
      ))}
    </main>
  );
}
