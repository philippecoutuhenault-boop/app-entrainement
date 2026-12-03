import { PastilleZone } from "@/components/theme/pastille-zone";
import { Badge } from "@/components/ui/badge";
import {
  libelleEntier,
  libelleKmh,
  libelleMinKm,
  libellePourcentFtp,
} from "@/lib/metrics/libelles-zones";
import type { TypeZone, Zone } from "@/lib/metrics/zones";

export const TITRES_ZONES: Record<TypeZone, string> = {
  fc: "Zones FC",
  allure: "Zones d'allure",
  puissance: "Zones de puissance",
};

/** En-têtes des colonnes de bornes pour chaque type de zone. */
function colonnes(type: TypeZone, ftpW: number | null): { titre: string; valeur: (z: Zone) => string }[] {
  switch (type) {
    case "fc":
      return [{ titre: "FC (bpm)", valeur: libelleEntier }];
    case "allure":
      return [
        { titre: "Vitesse (km/h)", valeur: libelleKmh },
        { titre: "Allure (min/km)", valeur: libelleMinKm },
      ];
    case "puissance":
      return [
        { titre: "Puissance (W)", valeur: libelleEntier },
        ...(ftpW ? [{ titre: "% FTP", valeur: (z: Zone) => libellePourcentFtp(z, ftpW) }] : []),
      ];
  }
}

/** Tableau en lecture seule des 5 zones d'un type. */
export function TableauZones({
  type,
  zones,
  ftpW = null,
}: {
  type: TypeZone;
  zones: Zone[];
  ftpW?: number | null;
}) {
  if (zones.length === 0) return null;
  const cols = colonnes(type, ftpW);
  const estimee = zones.some((z) => z.estimee);
  return (
    <section className="flex flex-col gap-2">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        {TITRES_ZONES[type]}
        {estimee && <Badge variant="attention">estimé</Badge>}
      </h4>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="py-1 pr-3 font-normal">Zone</th>
            {cols.map((c) => (
              <th key={c.titre} className="py-1 pr-3 font-normal">
                {c.titre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zones.map((z) => (
            <tr key={z.numero} className="border-t">
              <td className="py-1.5 pr-3 font-medium">
                <PastilleZone zone={z.numero} />
              </td>
              {cols.map((c) => (
                <td key={c.titre} className="py-1.5 pr-3">
                  {c.valeur(z)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {estimee && (
        <p className="text-xs text-muted-foreground">
          Valeurs provisoires : zones FC de course moins 8 bpm, en attendant un test vélo.
        </p>
      )}
    </section>
  );
}
