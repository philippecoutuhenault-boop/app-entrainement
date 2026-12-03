import { chargeCourte } from "@/lib/charge/affichage";
import { LIBELLES_SPORT } from "@/lib/fit/sport";
import { tauxRealisation, texteTaux, type TotauxSemaine, type Volume } from "@/lib/calendrier/totaux";
import { hm, kmCourt } from "@/lib/calendrier/vue";
import type { SportActivite } from "@/lib/fit/sport";
import { varSport } from "@/lib/theme/palette";

function Ligne({ volume }: { volume: Volume | undefined }) {
  if (!volume || volume.nb === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="tabular-nums">
      {hm(volume.dureeS)} · {kmCourt(volume.distanceM)}
      {volume.deniveleM > 0 && ` · ${Math.round(volume.deniveleM)} m`}
      {" · "}
      <span
        title={
          volume.chargesIncompletes > 0
            ? `Charge minimale : ${volume.chargesIncompletes} séance(s) sans charge connue, non comptée(s) comme 0`
            : "Charge (unité TSS)"
        }
      >
        {volume.chargesIncompletes > 0 && volume.chargesIncompletes === volume.nb
          ? "charge ?"
          : `charge ${volume.chargesIncompletes > 0 ? "≥ " : ""}${chargeCourte(volume.charge)}`}
      </span>
    </span>
  );
}

/**
 * Totaux d'une semaine (lundi → dimanche) : prévu et réalisé côte à côte, par
 * sport et au total (heures h:mm, km, D+, charge). Des nombres, sans couleur de conformité.
 * « ≥ » : au moins une séance n'a pas de charge connue (jamais comptée comme 0).
 * Le taux de réalisation (réalisé ÷ prévu, en %) n'apparaît que si l'option
 * est activée dans Paramètres; c'est un nombre, sans couleur.
 */
export function TotauxSemaineCalendrier({
  totaux,
  compact = false,
  afficherTaux = false,
}: {
  totaux: TotauxSemaine;
  compact?: boolean;
  afficherTaux?: boolean;
}) {
  const sports: SportActivite[] = [
    ...new Set([...totaux.prevu.parSport.map((p) => p.sport), ...totaux.realise.parSport.map((r) => r.sport)]),
  ];
  const vol = (col: "prevu" | "realise", s: SportActivite) => totaux[col].parSport.find((p) => p.sport === s)?.volume;

  return (
    <div className="flex flex-col gap-2 text-xs" aria-label={`Totaux de la semaine du ${totaux.lundi}`}>
      <p className="font-medium text-foreground">Semaine{compact ? ` du ${totaux.lundi}` : ""}</p>
      {sports.length === 0 && <p className="text-muted-foreground">Aucune séance.</p>}
      {[...sports.map((s) => ({ cle: s as string, titre: LIBELLES_SPORT[s], sport: s as SportActivite | null })), ...(sports.length ? [{ cle: "total", titre: "Total", sport: null }] : [])].map(
        ({ cle, titre, sport }) => (
          <dl key={cle} className={sport ? "" : "border-t pt-1.5 font-medium"}>
            <dt className="flex items-center gap-1.5">
              {sport && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: varSport(sport) }} />}
              {titre}
            </dt>
            <dd className="grid grid-cols-[3.2rem_1fr] gap-x-1">
              <span className="text-muted-foreground">Prévu</span>
              <Ligne volume={sport ? vol("prevu", sport) : totaux.prevu.total} />
              <span className="text-muted-foreground">Réalisé</span>
              <Ligne volume={sport ? vol("realise", sport) : totaux.realise.total} />
              {afficherTaux && (
                <>
                  <span className="text-muted-foreground">Taux</span>
                  <span className="tabular-nums" title="Réalisé ÷ prévu de la semaine">
                    {texteTaux(
                      tauxRealisation(
                        sport ? vol("prevu", sport) : totaux.prevu.total,
                        sport ? vol("realise", sport) : totaux.realise.total,
                      ),
                    )}
                  </span>
                </>
              )}
            </dd>
          </dl>
        ),
      )}
    </div>
  );
}
