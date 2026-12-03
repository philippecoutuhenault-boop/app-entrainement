"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { enregistrerAfficherTaux, type EtatPreference } from "@/lib/calendrier/actions-preferences";

const ETAT_INITIAL: EtatPreference = { statut: "initial" };

/** Case « Afficher le taux de réalisation » (désactivée par défaut). */
export function FormulaireTauxRealisation({ active }: { active: boolean }) {
  const [etat, action, enCours] = useActionState(enregistrerAfficherTaux, ETAT_INITIAL);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="taux" defaultChecked={active} className="size-5 accent-foreground" />
          Afficher le taux de réalisation
        </label>
        <Button type="submit" size="lg" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Dans les totaux de la semaine du calendrier : réalisé ÷ prévu, en %, pour la durée et la charge. Un nombre,
        sans couleur.
      </p>
      <p aria-live="polite" className="text-sm">
        {etat.statut === "enregistre" && (etat.active ? "Taux affiché." : "Taux masqué.")}
        {etat.statut === "erreur" && <span className="text-destructive">{etat.message}</span>}
      </p>
    </form>
  );
}
