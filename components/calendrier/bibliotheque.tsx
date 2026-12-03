"use client";

import { useState } from "react";
import Link from "next/link";
import { useDraggable } from "@dnd-kit/core";
import { cn } from "cn";
import { SELECT } from "@/components/seances/editeur-etapes";
import { PastilleType } from "@/components/theme/pastille-type";
import { hm, kmCourt } from "@/lib/calendrier/vue";
import { toutesLesEtiquettes, type ModeleSeance } from "@/lib/seances/types";
import { varSport } from "@/lib/theme/palette";

export type ModeleCarte = Pick<ModeleSeance, "id" | "nom" | "sport" | "type" | "dureeS" | "distanceM" | "tags">;

function ModeleGlissable({ modele }: { modele: ModeleCarte }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `modele:${modele.id}`,
    data: { genre: "modele", id: modele.id },
  });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      aria-roledescription="séance type à glisser sur un jour"
      className={cn(
        "cursor-grab rounded-md border-[1.5px] border-dashed bg-card px-2 py-1.5 active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
      style={{ borderColor: varSport(modele.sport) }}
    >
      <span className="flex items-start gap-1">
        <span className="flex-1 text-sm leading-tight font-medium">{modele.nom}</span>
        <PastilleType type={modele.type} compact />
      </span>
      <span className="block text-xs text-muted-foreground tabular-nums">
        {[modele.dureeS ? hm(modele.dureeS) : null, modele.distanceM ? kmCourt(modele.distanceM) : null].filter(Boolean).join(" · ")}
      </span>
    </li>
  );
}

/** Panneau latéral : séances types à glisser sur un jour du calendrier (bureau). */
export function BibliothequeCalendrier({ modeles }: { modeles: ModeleCarte[] }) {
  const [etiquette, setEtiquette] = useState("");
  const etiquettes = toutesLesEtiquettes(modeles);
  const visibles = etiquette ? modeles.filter((m) => m.tags.includes(etiquette)) : modeles;

  return (
    <aside aria-label="Séances types" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Séances types</h2>
        <Link href="/seances-types" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
          Gérer
        </Link>
      </div>
      {modeles.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Aucune séance type. Crée-en dans <Link href="/seances-types" className="underline">Séances types</Link> ou avec
          « Enregistrer comme modèle » dans l&apos;éditeur.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">Glisse une séance type sur un jour pour la prévoir.</p>
          {etiquettes.length > 0 && (
            <select aria-label="Filtrer par étiquette" className={SELECT} value={etiquette} onChange={(e) => setEtiquette(e.currentTarget.value)}>
              <option value="">Toutes les étiquettes</option>
              {etiquettes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          <ul className="flex max-h-[70vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {visibles.map((m) => (
              <ModeleGlissable key={m.id} modele={m} />
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}
