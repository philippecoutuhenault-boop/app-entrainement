import { cn } from "cn";
import { LIBELLES_TYPE, PASTILLES_TYPE, varZone, type TypeSeance } from "@/lib/theme/palette";

/**
 * Pastille du type de séance : couleur de zone, noire avec étoile (compétition)
 * ou contour neutre (technique, musculation). Le nom du type est toujours
 * présent : en texte, ou en info-bulle et pour les lecteurs d'écran (compact).
 */
export function PastilleType({ type, compact = false, className }: { type: TypeSeance | null; compact?: boolean; className?: string }) {
  if (!type) return null;
  const style = PASTILLES_TYPE[type];
  const libelle = LIBELLES_TYPE[type];
  const point =
    style.forme === "zone" ? (
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: varZone(style.zone) }} />
    ) : style.forme === "competition" ? (
      <span
        aria-hidden
        className="flex size-3.5 shrink-0 items-center justify-center rounded-full text-[0.6rem] leading-none text-background"
        style={{ background: "var(--type-competition)" }}
      >
        ★
      </span>
    ) : (
      <span aria-hidden className="size-2.5 shrink-0 rounded-full border border-foreground/60" />
    );
  return (
    <span title={libelle} className={cn("inline-flex items-center gap-1 text-xs", className)}>
      {point}
      <span className={compact ? "sr-only" : undefined}>{libelle}</span>
    </span>
  );
}
