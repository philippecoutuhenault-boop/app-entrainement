/**
 * Intervalles où le chrono tourne, à partir des événements « timer » du .FIT.
 * Les pauses (auto-pause ou bouton) en sont exclues. Pur.
 */
import type { EvenementFit } from "@/lib/fit/decodage";
import type { Intervalle } from "@/lib/metrics/temps-en-zones";

const ARRETS = new Set(["stop", "stopAll", "stopDisable", "stopDisableAll"]);

/**
 * debut : heure de début de l'activité; finS : fin en s depuis le début
 * (temps écoulé). Sans événement de chrono, toute l'activité compte.
 */
export function intervallesChrono(
  evenements: readonly EvenementFit[],
  debut: Date,
  finS: number,
): Intervalle[] {
  const t0 = debut.getTime();
  const chrono = evenements
    .filter((e) => e.event === "timer" && e.timestamp instanceof Date && e.eventType)
    .map((e) => ({
      t: Math.min(Math.max((e.timestamp!.getTime() - t0) / 1000, 0), finS),
      marche: !ARRETS.has(e.eventType!),
    }))
    .sort((a, b) => a.t - b.t);

  if (chrono.length === 0) return [{ debut: 0, fin: finS }];

  const intervalles: Intervalle[] = [];
  // Si le premier événement est un arrêt, le chrono tournait depuis le début.
  let depuis: number | null = chrono[0]!.marche ? null : 0;
  for (const e of chrono) {
    if (e.marche && depuis === null) {
      depuis = e.t;
    } else if (!e.marche && depuis !== null) {
      if (e.t > depuis) intervalles.push({ debut: depuis, fin: e.t });
      depuis = null;
    }
  }
  if (depuis !== null && finS > depuis) intervalles.push({ debut: depuis, fin: finS });
  return intervalles;
}
