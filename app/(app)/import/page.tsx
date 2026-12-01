import type { Metadata } from "next";
import { ZoneDepot } from "@/components/import/zone-depot";

export const metadata: Metadata = { title: "Import · App d'entraînement" };

export default function Import() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Importer des fichiers .FIT</h1>
        <p className="text-sm text-muted-foreground">
          Durée, distance et D+ viennent du fichier, comme dans Garmin Connect. Une activité qui
          commence à moins de 60 s d&apos;une activité du même sport déjà enregistrée est un
          doublon : elle n&apos;est pas importée de nouveau.
        </p>
      </header>
      <ZoneDepot />
    </main>
  );
}
