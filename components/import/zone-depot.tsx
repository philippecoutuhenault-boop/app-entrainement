"use client";

import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { importerFichierFit, type ResultatImport } from "@/lib/activites/import";
import { estNomFit, TAILLE_MAX_FIT } from "@/lib/activites/limites";

interface Ligne {
  cle: string;
  nom: string;
  resultat: ResultatImport | "attente" | "en_cours";
}

/** Envoie les fichiers un à un et affiche le résultat de chacun. */
export function ZoneDepot() {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [survol, setSurvol] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const champ = useRef<HTMLInputElement>(null);

  const maj = (cle: string, resultat: Ligne["resultat"]) =>
    setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, resultat } : l)));

  async function traiter(fichiers: File[]) {
    if (fichiers.length === 0 || occupe) return;
    setOccupe(true);
    const nouvelles = fichiers.map((f, i) => ({
      cle: `${Date.now()}-${i}-${f.name}`,
      nom: f.name,
      resultat: "attente" as const,
    }));
    setLignes((ls) => [...nouvelles, ...ls]);

    for (const [i, f] of fichiers.entries()) {
      const { cle } = nouvelles[i]!;
      if (!estNomFit(f.name)) {
        maj(cle, { statut: "erreur", message: "Ce n'est pas un fichier .FIT." });
        continue;
      }
      if (f.size > TAILLE_MAX_FIT) {
        maj(cle, { statut: "erreur", message: "Fichier trop gros (4 Mo au maximum)." });
        continue;
      }
      maj(cle, "en_cours");
      try {
        const donnees = new FormData();
        donnees.set("fichier", f);
        maj(cle, await importerFichierFit(donnees));
      } catch {
        maj(cle, { statut: "erreur", message: "Envoi impossible. Vérifie ta connexion et réessaie." });
      }
    }
    setOccupe(false);
    if (champ.current) champ.current.value = "";
  }

  function deposer(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setSurvol(false);
    void traiter(Array.from(e.dataTransfer.files));
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={deposer}
        className={cn(
          "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center",
          survol ? "border-primary bg-muted" : "border-border",
        )}
      >
        <p className="hidden text-sm text-muted-foreground sm:block">
          Glisse un ou plusieurs fichiers .FIT ici, ou
        </p>
        <label className={cn(buttonVariants({ size: "lg" }), "min-h-11 cursor-pointer px-4")}>
          Choisir des fichiers .FIT
          {/* Sans filtre « accept » : certains téléphones grisent les .FIT sinon. */}
          <input
            ref={champ}
            type="file"
            multiple
            className="sr-only"
            disabled={occupe}
            onChange={(e) => void traiter(Array.from(e.target.files ?? []))}
          />
        </label>
        <p className="text-xs text-muted-foreground">4 Mo au maximum par fichier.</p>
      </div>

      {lignes.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10" aria-live="polite">
          {lignes.map((l) => (
            <li key={l.cle} className="flex flex-col gap-1 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{l.nom}</span>
                <Etat resultat={l.resultat} />
              </div>
              <Detail resultat={l.resultat} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Etat({ resultat }: { resultat: Ligne["resultat"] }) {
  if (resultat === "attente") return <Badge variant="outline">En attente</Badge>;
  if (resultat === "en_cours") return <Badge variant="outline">Import…</Badge>;
  if (resultat.statut === "importe") return <Badge>Importé</Badge>;
  if (resultat.statut === "doublon") return <Badge variant="secondary">Doublon</Badge>;
  return <Badge variant="attention">Erreur</Badge>;
}

function Detail({ resultat }: { resultat: Ligne["resultat"] }) {
  if (typeof resultat === "string") return null;
  if (resultat.statut === "erreur") {
    return <p className="text-sm text-muted-foreground">{resultat.message}</p>;
  }
  const r = resultat.resume;
  return (
    <p className="text-sm text-muted-foreground">
      {r.date} à {r.heure} · {r.sport} · {r.duree} · {r.distance}
      {" · "}
      <Link href={`/activites/${resultat.id}`} className="text-primary underline-offset-4 hover:underline">
        {resultat.statut === "doublon" ? "voir l'activité existante" : "voir l'activité"}
      </Link>
    </p>
  );
}
