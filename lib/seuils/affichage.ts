/** Libellés des seuils pour la page Paramètres (fr-CA). Pur. */
import { formaterAllureDepuisKmh, formaterMinSec } from "@/lib/metrics/allure";
import { formaterKmh } from "@/lib/metrics/libelles-zones";
import type { ValeursSeuil } from "@/lib/metrics/zones";
import type { SportParametres } from "@/lib/seuils/validation";

export const NOMS_SPORT: Record<SportParametres, string> = {
  course: "Course",
  velo: "Vélo",
  natation: "Natation",
};

const vitesse = (kmh: number) => `${formaterKmh(kmh)} km/h (${formaterAllureDepuisKmh(kmh)}/km)`;

function seuilLt(fc: number | null, kmh: number | null): string | null {
  const parties = [fc !== null ? `${fc} bpm` : null, kmh !== null ? vitesse(kmh) : null].filter(
    (p): p is string => p !== null,
  );
  return parties.length > 0 ? parties.join(" · ") : null;
}

/** Lignes « libellé : valeur » des seuils d'un sport. Les seuils vides sont omis (sauf la CSS). */
export function lignesSeuil(
  sport: SportParametres,
  v: ValeursSeuil,
): { libelle: string; valeur: string }[] {
  const lignes: { libelle: string; valeur: string | null }[] = [];
  if (sport === "velo") lignes.push({ libelle: "FTP", valeur: v.ftpW !== null ? `${v.ftpW} W` : null });
  if (sport !== "natation") {
    lignes.push(
      { libelle: "FC max", valeur: v.fcMax !== null ? `${v.fcMax} bpm` : null },
      { libelle: "LT1", valeur: seuilLt(v.lt1Fc, sport === "course" ? v.lt1Kmh : null) },
      { libelle: "LT2", valeur: seuilLt(v.lt2Fc, sport === "course" ? v.lt2Kmh : null) },
    );
  } else {
    lignes.push({
      libelle: "CSS",
      valeur: v.cssS100m !== null ? `${formaterMinSec(v.cssS100m)} /100 m` : "à tester",
    });
  }
  return lignes.filter((l): l is { libelle: string; valeur: string } => l.valeur !== null);
}
