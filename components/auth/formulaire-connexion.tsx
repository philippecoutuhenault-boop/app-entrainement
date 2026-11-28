"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { envoyerLienMagique, type EtatConnexion } from "@/lib/auth/actions";

const MESSAGES_ERREUR: Record<string, string> = {
  lien: "Ce lien est invalide ou expiré. Demande un nouveau lien.",
  "non-autorise": "Ce compte n'est pas autorisé.",
};

const ETAT_INITIAL: EtatConnexion = { statut: "initial" };

export function FormulaireConnexion() {
  const params = useSearchParams();
  const [etat, action, enCours] = useActionState(envoyerLienMagique, ETAT_INITIAL);
  const erreurUrl = MESSAGES_ERREUR[params.get("erreur") ?? ""];

  if (etat.statut === "envoye") {
    return (
      <p role="status" className="text-base">
        Si ce courriel est autorisé, un lien de connexion vient d&apos;être envoyé.
        Ouvre-le sur cet appareil.
      </p>
    );
  }

  const message = etat.statut === "erreur" ? etat.message : erreurUrl;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <label className="flex flex-col gap-2 text-sm font-medium">
        Courriel
        <input
          type="email"
          name="courriel"
          required
          autoComplete="email"
          inputMode="email"
          className="h-11 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={enCours}>
        {enCours ? "Envoi…" : "Recevoir un lien de connexion"}
      </Button>
    </form>
  );
}
