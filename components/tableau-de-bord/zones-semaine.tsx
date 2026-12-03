import { Bloc } from "@/components/tableau-de-bord/bloc";
import { NUMEROS_ZONE } from "@/lib/metrics/zones";
import { minutes } from "@/lib/tableau-de-bord/affichage";
import { chargerZones } from "@/lib/tableau-de-bord/chargement.server";
import { varZone } from "@/lib/theme/palette";

/** 5. Temps par zone FC de la semaine : une barre horizontale (Z1 gris → Z5 rouge) et les minutes. */
export async function BlocZonesSemaine() {
  const { lundi, dimanche, minutes: m } = await chargerZones();
  const zones = NUMEROS_ZONE.filter((n) => m.zones[n] > 0);
  return (
    <Bloc titre="Temps par zone" description={`Zones FC, du lundi ${lundi} au dimanche ${dimanche}.`}>
      {m.total === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun temps en zone FC cette semaine.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`Temps par zone : ${NUMEROS_ZONE.map((n) => `Z${n} ${m.zones[n]} min`).join(", ")}`}
            className="flex h-6 w-full gap-0.5 overflow-hidden rounded"
          >
            {zones.map((n) => (
              <div
                key={n}
                title={`Z${n} : ${minutes(m.zones[n])}`}
                className="h-full min-w-1"
                style={{ flexGrow: m.zones[n], flexBasis: 0, background: varZone(n) }}
              />
            ))}
          </div>
          <ul className="grid grid-cols-5 gap-1 text-xs">
            {NUMEROS_ZONE.map((n) => (
              <li key={n} className="flex flex-col items-start gap-0.5">
                <span className="flex items-center gap-1 font-medium">
                  <span aria-hidden className="size-2.5 rounded-sm" style={{ background: varZone(n) }} />Z{n}
                </span>
                <span className="tabular-nums">{minutes(m.zones[n])}</span>
                <span className="text-muted-foreground tabular-nums">{Math.round((100 * m.zones[n]) / m.total)} %</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {m.sansZone > 0 && (
        <p className="text-xs text-muted-foreground">Sans zone FC (pas de signal, ou sport sans zones) : {minutes(m.sansZone)}.</p>
      )}
    </Bloc>
  );
}
