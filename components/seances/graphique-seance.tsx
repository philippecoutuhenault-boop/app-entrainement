import type { BarreSeance } from "@/lib/metrics/seance-estimee";
import { formaterDureeCourte } from "@/lib/seances/saisie";
import { varZone } from "@/lib/theme/palette";

const LARGEUR = 1000;
const HAUTEUR = 120;
const ECART = 2;

/**
 * Profil de la séance en barres : largeur selon la durée, hauteur selon
 * l'intensité, couleur selon la zone. Une étape de durée inconnue prend une
 * largeur moyenne; une étape sans cible est basse et neutre. Chaque barre a
 * son libellé (zone écrite) en info-bulle.
 */
export function GraphiqueSeance({
  barres,
  compact = false,
  dureeAxeS,
}: {
  barres: BarreSeance[];
  compact?: boolean;
  /** Durée représentée par toute la largeur (s), pour partager l'axe du temps avec un autre graphique. */
  dureeAxeS?: number;
}) {
  if (barres.length === 0) {
    return (
      <p className="flex h-16 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        Ajoute des étapes pour voir le profil de la séance.
      </p>
    );
  }
  const connues = barres.flatMap((b) => (b.dureeS ? [b.dureeS] : []));
  const parDefaut = connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : 300;
  const durees = barres.map((b) => b.dureeS ?? parDefaut);
  const total = Math.max(durees.reduce((a, b) => a + b, 0), dureeAxeS ?? 0);
  // Avec un axe partagé, pas d'écart entre les barres : la position suit exactement le temps.
  const ecart = dureeAxeS ? 0 : ECART;
  const echelle = (LARGEUR - ecart * (barres.length - 1)) / total;

  const largeurs = durees.map((d) => Math.max(1, d * echelle));
  const positions = largeurs.map((_, i) => largeurs.slice(0, i).reduce((a, l) => a + l + ecart, 0));
  const resume = barres
    .map((b) => b.libelle)
    .slice(0, 12)
    .join(", ");
  return (
    <svg
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      preserveAspectRatio="none"
      className={compact ? "h-10 w-full" : "h-28 w-full"}
      role="img"
      aria-label={`Profil de la séance : ${resume}${barres.length > 12 ? "…" : ""}`}
    >
      <line x1={0} x2={LARGEUR} y1={HAUTEUR - 0.5} y2={HAUTEUR - 0.5} stroke="var(--border)" />
      {barres.map((b, i) => {
        const largeur = largeurs[i]!;
        const x = positions[i]!;
        const hauteur = Math.max(0.1, b.intensite) * HAUTEUR;
        return (
          <rect
            key={i}
            x={x}
            y={HAUTEUR - hauteur}
            width={largeur}
            height={hauteur}
            rx={2}
            fill={b.zone ? varZone(b.zone) : "var(--muted-foreground)"}
            opacity={b.zone ? 1 : 0.35}
          >
            <title>{`${b.dureeS ? formaterDureeCourte(b.dureeS) : "durée inconnue"} · ${b.libelle}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}
