import type { Metadata } from "next";
import { FormulaireSeuil } from "@/components/parametres/formulaire-seuil";
import { SectionSport } from "@/components/parametres/section-sport";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

      <Card id="ajouter">
        <CardHeader>
          <CardTitle className="text-lg">Ajouter un seuil</CardTitle>
          <CardDescription>
            Après un test : entre les nouveaux seuils, vérifie l&apos;aperçu des zones, puis
            enregistre.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormulaireSeuil
            aujourdhui={date}
            enVigueur={{
              course: parSport.course.enVigueur?.seuil ?? null,
              velo: parSport.velo.enVigueur?.seuil ?? null,
              natation: parSport.natation.enVigueur?.seuil ?? null,
            }}
            fcVeloEstimeeActuelle={
              parSport.velo.enVigueur?.zones.fc.some((z) => z.estimee) ?? true
            }
          />
        </CardContent>
      </Card>
    </main>
  );
}
