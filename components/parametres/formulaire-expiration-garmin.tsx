"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { enregistrerExpirationCle, type EtatExpirationCle } from "@/lib/garmin/actions-cle";

const ETAT_INITIAL: EtatExpirationCle = { statut: "initial" };

/** Champ « Date d'expiration de la clé Garmin » (vide pour effacer). */
export function FormulaireExpirationGarmin({ date }: { date: string | null }) {
  const [etat, action, enCours] = useActionState(enregistrerExpirationCle, ETAT_INITIAL);

  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="garmin-expiration" className="text-sm font-medium">
        Date d&apos;expiration de la clé Garmin
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="garmin-expiration"
          name="date"
          type="date"
          defaultValue={date ?? ""}
          className="w-auto"
          aria-describedby="garmin-expiration-aide"
        />
        <Button type="submit" size="lg" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
      <p id="garmin-expiration-aide" className="text-sm text-muted-foreground">
        Indiquée par Garmin Connect à la création de la clé. Un avertissement apparaît 7 jours avant.
      </p>
      <p aria-live="polite" className="text-sm">
        {etat.statut === "enregistre" &&
          (etat.date ? `Date enregistrée : ${etat.date}.` : "Date effacée.")}
        {etat.statut === "erreur" && <span className="text-destructive">{etat.message}</span>}
      </p>
    </form>
  );
}
