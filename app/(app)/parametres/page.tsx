import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { AvertissementCle } from "@/components/garmin/avertissement-cle";
import { ImportHistorique } from "@/components/garmin/import-historique";
import { FormulaireCouleursSports } from "@/components/parametres/formulaire-couleurs-sports";
import { FormulaireExpirationGarmin } from "@/components/parametres/formulaire-expiration-garmin";
import { FormulaireSeuil } from "@/components/parametres/formulaire-seuil";
import { FormulaireTauxRealisation } from "@/components/parametres/formulaire-taux-realisation";
import { RecalculCharge } from "@/components/parametres/recalcul-charge";
import { SectionSport } from "@/components/parametres/section-sport";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { lireAfficherTaux } from "@/lib/calendrier/preferences.server";
import { compterChargesEnAttente } from "@/lib/charge/lecture.server";
import { LIBELLES_TABLE, TABLES_EXPORT } from "@/lib/export/csv";
import { lireExpirationCle } from "@/lib/garmin/cle";
import { dateMinimum, ilYaDouzeMois } from "@/lib/garmin/import-historique";
import { lireImportHistorique } from "@/lib/garmin/import-historique.server";
import { lireSeuilsParametres } from "@/lib/seuils/lecture";
import { SPORTS_PARAMETRES } from "@/lib/seuils/validation";
import { couleursEffectives } from "@/lib/theme/couleurs-sports";
import { lireCouleursSports } from "@/lib/theme/couleurs-sports.server";

export const metadata: Metadata = { title: "Paramètres · App d'entraînement" };

/** L'import de l'historique et le recalcul de la charge travaillent jusqu'à 40-50 s par appel. */
export const maxDuration = 60;

export default async function Parametres() {
  const [{ date, parSport }, cleGarmin, importHistorique, couleursSports, chargesEnAttente, afficherTaux] = await Promise.all([
    lireSeuilsParametres(),
    lireExpirationCle(),
    lireImportHistorique(),
    lireCouleursSports(),
    compterChargesEnAttente(),
    lireAfficherTaux(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Paramètres</h1>
        <p className="text-sm text-muted-foreground">
          Seuils et zones en vigueur le {date}. Un nouveau seuil s&apos;applique à partir de sa
          date d&apos;effet; les anciens restent inchangés.
        </p>
      </header>

      <AvertissementCle etat={cleGarmin.etat} />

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

      <Card id="charge">
        <CardHeader>
          <CardTitle className="text-lg">Charge</CardTitle>
          <CardDescription>
            La charge de chaque activité (unité TSS, 1 h au seuil = 100) se calcule seule après chaque synchro,
            import ou nouveau seuil, avec les seuils en vigueur à sa date. Le recalcul complet refait toutes les
            activités, puis forme, fatigue, fraîcheur, ACWR, monotonie et contrainte (table daily_metrics).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecalculCharge enAttente={chargesEnAttente} />
        </CardContent>
      </Card>

      <Card id="garmin">
        <CardHeader>
          <CardTitle className="text-lg">Garmin</CardTitle>
          <CardDescription>
            Clé API personnelle Garmin : la clé elle-même reste dans les variables
            d&apos;environnement du serveur (GARMIN_API_KEY).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FormulaireExpirationGarmin date={cleGarmin.date} />
          <Link href="/parametres/garmin" className={buttonVariants({ variant: "outline", size: "lg", className: "w-fit" })}>
            Diagnostic Garmin
          </Link>
          <ImportHistorique
            etatInitial={importHistorique}
            dateParDefaut={ilYaDouzeMois(date)}
            dateMin={dateMinimum(date)}
            aujourdhui={date}
          />
        </CardContent>
      </Card>

      <Card id="couleurs">
        <CardHeader>
          <CardTitle className="text-lg">Couleurs des sports</CardTitle>
          <CardDescription>
            Couleur des cartes du calendrier, pour le mode clair et le mode sombre. Les couleurs des zones et
            des types sont fixes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormulaireCouleursSports couleurs={couleursEffectives(couleursSports)} />
        </CardContent>
      </Card>

      <Card id="calendrier">
        <CardHeader>
          <CardTitle className="text-lg">Calendrier</CardTitle>
          <CardDescription>
            Les totaux de la semaine montrent le prévu et le réalisé côte à côte. Le taux de réalisation est
            facultatif.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormulaireTauxRealisation active={afficherTaux} />
        </CardContent>
      </Card>

      <Card id="export">
        <CardHeader>
          <CardTitle className="text-lg">Exporter mes données</CardTitle>
          <CardDescription>
            Un fichier CSV par table (UTF-8, virgule), qui s&apos;ouvre dans Excel ou Numbers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-wrap gap-2">
            {TABLES_EXPORT.map((t) => (
              <li key={t}>
                <a
                  href={`/api/export/${t}`}
                  download
                  className={buttonVariants({ variant: "outline", size: "lg", className: "min-h-11" })}
                >
                  <Download aria-hidden />
                  {LIBELLES_TABLE[t]}
                </a>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
