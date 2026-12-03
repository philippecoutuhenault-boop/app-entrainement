import { cn } from "cn";
import type { NumeroZone } from "@/lib/metrics/zones";
import { varZone } from "@/lib/theme/palette";

/** Carré à la couleur d'une zone, suivi de son numéro écrit (la couleur seule ne porte jamais l'information). */
export function PastilleZone({ zone, className, masquerTexte = false }: { zone: NumeroZone; className?: string; masquerTexte?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: varZone(zone) }} />
      <span className={masquerTexte ? "sr-only" : undefined}>Z{zone}</span>
    </span>
  );
}
