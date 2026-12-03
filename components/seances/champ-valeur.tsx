"use client";

import { useState } from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";

/**
 * Champ texte lu à la sortie (blur) ou à Entrée : la valeur n'est transmise
 * que si elle est valide; sinon le champ est marqué invalide et garde le texte.
 */
export function ChampValeur<T>({
  valeur,
  lire,
  formater,
  onChange,
  vide = false,
  className,
  ...props
}: {
  valeur: T | null;
  lire: (texte: string) => T | null;
  formater: (v: T) => string;
  onChange: (v: T | null) => void;
  /** Le champ peut être laissé vide (valeur null). */
  vide?: boolean;
  className?: string;
  "aria-label"?: string;
  id?: string;
  placeholder?: string;
  inputMode?: "text" | "decimal" | "numeric";
}) {
  const affiche = valeur === null ? "" : formater(valeur);
  const [texte, setTexte] = useState(affiche);
  const [derniere, setDerniere] = useState(affiche);
  const [invalide, setInvalide] = useState(false);

  // Valeur changée de l'extérieur (ex. autre unité) : on réaffiche.
  if (affiche !== derniere) {
    setDerniere(affiche);
    setTexte(affiche);
    setInvalide(false);
  }

  const valider = () => {
    if (texte.trim() === "") {
      if (vide) {
        setInvalide(false);
        onChange(null);
      } else setInvalide(true);
      return;
    }
    const v = lire(texte);
    if (v === null) {
      setInvalide(true);
      return;
    }
    setInvalide(false);
    const nouveau = formater(v);
    setTexte(nouveau);
    setDerniere(nouveau);
    onChange(v);
  };

  return (
    <Input
      {...props}
      value={texte}
      aria-invalid={invalide || undefined}
      onChange={(e) => setTexte(e.currentTarget.value)}
      onBlur={valider}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          valider();
        }
      }}
      className={cn("h-10 tabular-nums", className)}
    />
  );
}
