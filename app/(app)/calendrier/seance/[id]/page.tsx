import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChoixLiaison } from "@/components/liaison/choix-liaison";
import { EditeurSeance } from "@/components/seances/editeur";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { aujourdhui } from "@/lib/dates";
import { lireLiaisonSeance } from "@/lib/liaison/lecture.server";
import { lireSeancePrevue, lireZonesSeance } from "@/lib/seances/lecture";
import { donneesDeSeance } from "@/lib/seances/types";

export const metadata: Metadata = { title: "Séance prévue · App d'entraînement" };

export default async function SeancePrevue({ params }: PageProps<"/calendrier/seance/[id]">) {
  const { id } = await params;
  const seance = await lireSeancePrevue(id);
  if (!seance) notFound();
  const [zones, liaison] = await Promise.all([lireZonesSeance(seance.sport, seance.date), lireLiaisonSeance(seance)]);
  const retour = `/calendrier?date=${seance.date}`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href={retour} className="text-sm text-muted-foreground hover:text-foreground">
          ← Calendrier
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{seance.titre}</h1>
        <p className="text-sm text-muted-foreground">Séance prévue le {seance.date}</p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Activité réalisée</CardTitle>
        </CardHeader>
        <CardContent>
          <ChoixLiaison mode="seance" id={seance.id} etat={liaison} />
        </CardContent>
      </Card>
      <EditeurSeance
        mode="prevue"
        id={seance.id}
        initial={donneesDeSeance(seance)}
        zonesInitiales={zones}
        retour={retour}
        aujourdhui={aujourdhui()}
      />
    </main>
  );
}
