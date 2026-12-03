"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/**
 * Icône « i » qui ouvre une courte explication. Clavier : Entrée ou Espace
 * ouvre et ferme, Échap ferme; un clic ailleurs ferme.
 */
export function BoutonInfo({ titre, texte }: { titre: string; texte: string }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const racine = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermerDehors = (e: PointerEvent) => {
      if (racine.current && !racine.current.contains(e.target as Node)) setOuvert(false);
    };
    const fermerEchap = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("pointerdown", fermerDehors);
    document.addEventListener("keydown", fermerEchap);
    return () => {
      document.removeEventListener("pointerdown", fermerDehors);
      document.removeEventListener("keydown", fermerEchap);
    };
  }, [ouvert]);

  return (
    <span ref={racine} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={id}
        aria-label={`Qu'est-ce que ${titre.toLowerCase()} ?`}
        onClick={() => setOuvert((o) => !o)}
        className="-m-2 inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Info aria-hidden className="size-4" />
      </button>
      {ouvert && (
        <span
          id={id}
          role="note"
          className="absolute top-full right-0 z-20 mt-2 w-64 rounded-md border bg-popover p-3 text-left text-sm font-normal text-popover-foreground shadow-md"
        >
          <span className="mb-1 block font-medium">{titre}</span>
          {texte}
        </span>
      )}
    </span>
  );
}
