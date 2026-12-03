"use client";

import { useState, useTransition } from "react";
import { SELECT } from "@/components/seances/editeur-etapes";
import { PastilleType } from "@/components/theme/pastille-type";
import { modifierTypeActivite } from "@/lib/seances/actions";
import { LIBELLES_TYPE, TYPES_SEANCE, type TypeSeance } from "@/lib/theme/palette";

/** Type de séance d'une activité réalisée, modifiable à la main (vide par défaut). */
export function ChoixTypeActivite({ id, type }: { id: string; type: TypeSeance | null }) {
  const [valeur, setValeur] = useState(type);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="type-activite" className="text-sm font-medium">
        Type de séance
      </label>
      <select
        id="type-activite"
        className={SELECT}
        value={valeur ?? ""}
        disabled={enCours}
        onChange={(e) => {
          const nouveau = (e.currentTarget.value || null) as TypeSeance | null;
          const ancien = valeur;
          setValeur(nouveau);
          demarrer(async () => {
            const r = await modifierTypeActivite(id, nouveau);
            if (!r.ok) {
              setValeur(ancien);
              setMessage(r.message);
            } else setMessage("Type enregistré.");
          });
        }}
      >
        <option value="">Aucun</option>
        {TYPES_SEANCE.map((t) => (
          <option key={t} value={t}>
            {LIBELLES_TYPE[t]}
            {t === "competition" ? " ★" : ""}
          </option>
        ))}
      </select>
      <PastilleType type={valeur} />
      <span aria-live="polite" className="text-sm text-muted-foreground">
        {message}
      </span>
    </div>
  );
}
