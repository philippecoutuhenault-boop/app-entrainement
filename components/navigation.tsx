"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const LIENS = [
  { href: "/", libelle: "Accueil" },
  { href: "/calendrier", libelle: "Calendrier" },
  { href: "/seances-types", libelle: "Séances types" },
  { href: "/activites", libelle: "Activités" },
  { href: "/statistiques", libelle: "Stats" },
  { href: "/import", libelle: "Import" },
  { href: "/synchro", libelle: "Synchro" },
  { href: "/parametres", libelle: "Paramètres" },
] as const;

/** Navigation principale : cibles d'au moins 44 px, lisible sur téléphone. */
export function Navigation() {
  return <LiensNavigation chemin={usePathname()} />;
}

/**
 * Liens sans page active, le temps que le chemin soit connu (routes dynamiques
 * comme /activites/[id], où usePathname n'est disponible qu'à l'exécution).
 */
export function LiensNavigation({ chemin }: { chemin: string | null }) {
  return (
    <nav aria-label="Navigation principale">
      <ul className="flex flex-wrap items-center gap-1">
        {LIENS.map((l) => {
          const actif = chemin !== null && (l.href === "/" ? chemin === "/" : chemin.startsWith(l.href));
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={actif ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                  actif && "bg-muted text-foreground",
                )}
              >
                {l.libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
