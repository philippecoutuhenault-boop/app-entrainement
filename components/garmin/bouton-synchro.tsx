"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { synchroniserMaintenant, type EtatBoutonSynchro } from "@/lib/garmin/actions-synchro";

const ETAT_INITIAL: EtatBoutonSynchro = { statut: "initial" };

/** Lance la synchro Garmin tout de suite et en affiche le résumé. */
export function BoutonSynchro() {
  const [etat, action, enCours] = useActionState(synchroniserMaintenant, ETAT_INITIAL);
  const enErreur = etat.statut === "erreur" || (etat.statut === "termine" && etat.resultat !== "ok");

  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={enCours} className="min-h-11">
          <RefreshCw aria-hidden className={enCours ? "animate-spin" : undefined} />
          {enCours ? "Synchronisation…" : "Synchroniser maintenant"}
        </Button>
        <Link href="/synchro" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          État de la synchro
        </Link>
      </div>
      <div aria-live="polite" className="text-sm">
        {etat.statut === "termine" && (
          <p className={enErreur ? "text-destructive" : undefined}>
            {etat.resultat === "ok" ? "Synchro terminée : " : ""}
            {etat.resume}.
          </p>
        )}
        {etat.statut === "termine" && etat.resultat === "partielle" && (
          <ul className="list-disc pl-5 text-destructive">
            {etat.erreurs.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {etat.statut === "erreur" && <p className="text-destructive">{etat.message}</p>}
      </div>
    </form>
  );
}
