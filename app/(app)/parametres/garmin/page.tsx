import type { Metadata } from "next";
import Link from "next/link";
import { AvertissementCle } from "@/components/garmin/avertissement-cle";
import { Diagnostic } from "@/components/garmin/diagnostic";
import { aujourdhui } from "@/lib/dates";
import { lireExpirationCle } from "@/lib/garmin/cle";
import { troisDerniersJours } from "@/lib/garmin/points-acces";
import { cleGarminConfiguree } from "@/lib/garmin/serveur";

export const metadata: Metadata = { title: "Diagnostic Garmin · App d'entraînement" };

export default async function DiagnosticGarmin() {
  const { etat } = await lireExpirationCle();
  const { debut, fin } = troisDerniersJours(aujourdhui());
  const configuree = cleGarminConfiguree();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <Link href="/parametres#garmin" className="text-sm text-muted-foreground hover:underline">
          ← Paramètres
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Diagnostic Garmin</h1>
        <p className="text-sm text-muted-foreground">
          Appelle l&apos;API personnelle Garmin en lecture seule et montre la réponse brute, du{" "}
          {debut} au {fin}. Rien n&apos;est enregistré. Les adresses viennent du client Python
          officiel de Garmin (pas encore de docs/garmin-api/openapi.json) : une réponse 404 veut
          dire qu&apos;il faut essayer une autre adresse à la main.
        </p>
        <p className="text-sm">
          Clé GARMIN_API_KEY :{" "}
          {configuree ? (
            <strong>configurée sur le serveur</strong>
          ) : (
            <strong className="text-destructive">absente (variables d&apos;environnement)</strong>
          )}
        </p>
      </header>

      <AvertissementCle etat={etat} />

      <Diagnostic />
    </main>
  );
}
