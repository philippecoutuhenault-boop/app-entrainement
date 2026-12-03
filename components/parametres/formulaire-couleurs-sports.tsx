"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { enregistrerCouleursSports, type EtatCouleurs } from "@/lib/theme/actions-couleurs";
import { avertissementsLisibilite } from "@/lib/theme/couleurs-sports";
import {
  COULEURS_SPORTS,
  GROUPES_COULEUR_SPORT,
  LIBELLES_GROUPE_SPORT,
  type GroupeCouleurSport,
  type Teinte,
} from "@/lib/theme/palette";

const ETAT_INITIAL: EtatCouleurs = { statut: "initial" };
const MODES = { clair: "Mode clair", sombre: "Mode sombre" } as const;

/** Une couleur par sport et par mode (clair, sombre), avec contrôle de lisibilité. */
export function FormulaireCouleursSports({ couleurs }: { couleurs: Record<GroupeCouleurSport, Teinte> }) {
  const [etat, action, enCours] = useActionState(enregistrerCouleursSports, ETAT_INITIAL);
  const [valeurs, setValeurs] = useState(couleurs);
  const avertissements = avertissementsLisibilite(valeurs);

  return (
    <form action={action} className="flex flex-col gap-3">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="py-1 font-normal">Sport</th>
            {Object.values(MODES).map((m) => (
              <th key={m} className="py-1 font-normal">{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPES_COULEUR_SPORT.map((g) => (
            <tr key={g} className="border-t">
              <td className="py-1.5 pr-2">{LIBELLES_GROUPE_SPORT[g]}</td>
              {(["clair", "sombre"] as const).map((mode) => (
                <td key={mode} className="py-1.5 pr-2">
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="color"
                      name={`${g}-${mode}`}
                      value={valeurs[g][mode]}
                      aria-label={`${LIBELLES_GROUPE_SPORT[g]}, ${MODES[mode].toLowerCase()}`}
                      onChange={(e) => {
                        const v = e.currentTarget.value;
                        setValeurs((p) => ({ ...p, [g]: { ...p[g], [mode]: v } }));
                      }}
                      className="h-10 w-14 cursor-pointer rounded-md border bg-transparent p-1"
                    />
                    <span
                      className="rounded-md px-2 py-1 text-xs"
                      style={{
                        background: mode === "clair" ? "#ffffff" : "#171717",
                        color: valeurs[g][mode],
                        border: `1.5px solid ${valeurs[g][mode]}`,
                      }}
                      aria-hidden
                    >
                      aperçu
                    </span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {avertissements.length > 0 && (
        <ul className="text-sm text-muted-foreground" aria-live="polite">
          {avertissements.map((a) => (
            <li key={`${a.groupe}-${a.mode}`}>
              Peu lisible : {LIBELLES_GROUPE_SPORT[a.groupe]}, {MODES[a.mode].toLowerCase()} (contraste{" "}
              {a.contraste.toLocaleString("fr-CA")}:1, il faut au moins 3:1).
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <Button
          type="submit"
          name="reinitialiser"
          value="1"
          variant="outline"
          size="lg"
          disabled={enCours}
          onClick={() => setValeurs(COULEURS_SPORTS)}
        >
          Couleurs par défaut
        </Button>
      </div>
      <p aria-live="polite" className="text-sm">
        {etat.statut === "enregistre" && "Couleurs enregistrées."}
        {etat.statut === "erreur" && <span className="text-destructive">{etat.message}</span>}
      </p>
    </form>
  );
}
