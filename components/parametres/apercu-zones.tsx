"use client";

import { TITRES_ZONES } from "@/components/parametres/tableau-zones";
import { PastilleZone } from "@/components/theme/pastille-zone";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { libelleMinKm, libellePourcentFtp } from "@/lib/metrics/libelles-zones";
import { estEntier, type NumeroZone, type TypeZone, type Zone } from "@/lib/metrics/zones";

const UNITES: Record<TypeZone, string> = { fc: "bpm", allure: "km/h", puissance: "W" };

/** Aperçu modifiable des zones d'un type : chaque borne peut être ajustée à la main. */
export function ApercuZones({
  type,
  zones,
  ftpW,
  onAjuster,
}: {
  type: TypeZone;
  zones: Zone[];
  ftpW: number | null;
  onAjuster: (type: TypeZone, numero: NumeroZone, borne: "min" | "max", valeur: number) => void;
}) {
  if (zones.length === 0) return null;
  const pas = estEntier(type) ? 1 : 0.1;
  const complement =
    type === "allure"
      ? { titre: "min/km", valeur: libelleMinKm }
      : type === "puissance" && ftpW
        ? { titre: "% FTP", valeur: (z: Zone) => libellePourcentFtp(z, ftpW) }
        : null;

  const champ = (z: Zone, borne: "min" | "max") => {
    const v = z[borne];
    if (v === null) {
      return (
        <span className="block px-1 text-muted-foreground" title="Zone ouverte">
          —
        </span>
      );
    }
    return (
      <Input
        type="number"
        inputMode="decimal"
        step={pas}
        value={v}
        aria-label={`Z${z.numero} ${borne === "min" ? "début" : "fin"} (${UNITES[type]})`}
        className="h-10 px-2 tabular-nums"
        onChange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (Number.isFinite(n)) onAjuster(type, z.numero, borne, n);
        }}
      />
    );
  };

  return (
    <section className="flex flex-col gap-2">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        {TITRES_ZONES[type]} ({UNITES[type]})
        {zones.some((z) => z.estimee) && <Badge variant="attention">estimé</Badge>}
      </h4>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="w-10 py-1 font-normal">Zone</th>
            <th className="py-1 pr-2 font-normal">Début</th>
            <th className="py-1 pr-2 font-normal">Fin</th>
            {complement && <th className={type === "puissance" ? "py-1 font-normal whitespace-nowrap" : "py-1 font-normal"}>{complement.titre}</th>}
          </tr>
        </thead>
        <tbody>
          {zones.map((z) => (
            <tr key={z.numero} className="border-t">
              <td className="py-1.5 font-medium">
                <PastilleZone zone={z.numero} />
              </td>
              <td className="py-1.5 pr-2">{champ(z, "min")}</td>
              <td className="py-1.5 pr-2">{champ(z, "max")}</td>
              {complement && <td className={type === "puissance" ? "py-1.5 text-xs whitespace-nowrap" : "py-1.5 text-xs"}>{complement.valeur(z)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
