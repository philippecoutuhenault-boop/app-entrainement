import { Bloc } from "@/components/tableau-de-bord/bloc";
import type { Volume } from "@/lib/calendrier/totaux";
import { SPORTS_ACTIVITE, LIBELLES_SPORT, type SportActivite } from "@/lib/fit/sport";
import { chargerVolume } from "@/lib/tableau-de-bord/chargement.server";
import { varSport } from "@/lib/theme/palette";

const h1 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const km1 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 0 });

/** « 3,5 / 4,0 » : réalisé puis prévu, côte à côte, sans couleur de conformité. */
function Paire({ r, p }: { r: string; p: string }) {
  return (
    <td className="py-1.5 pl-2 text-right tabular-nums whitespace-nowrap">
      {r} <span className="text-muted-foreground">/ {p}</span>
    </td>
  );
}

function Ligne({ libelle, sport, r, p }: { libelle: string; sport: SportActivite | null; r: Volume; p: Volume }) {
  return (
    <tr className={sport ? undefined : "border-t font-medium"}>
      <th scope="row" className="py-1.5 pr-2 text-left font-[inherit]">
        <span className="flex items-center gap-2">
          {sport && <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: varSport(sport) }} />}
          {libelle}
        </span>
      </th>
      <Paire r={h1.format(r.dureeS / 3600)} p={h1.format(p.dureeS / 3600)} />
      <Paire r={km1.format(r.distanceM / 1000)} p={km1.format(p.distanceM / 1000)} />
      <Paire r={nf0.format(r.deniveleM)} p={nf0.format(p.deniveleM)} />
    </tr>
  );
}

const vide: Volume = { nb: 0, dureeS: 0, distanceM: 0, deniveleM: 0, charge: 0, chargesIncompletes: 0 };

/** 4. Volume de la semaine : heures, km et D+, réalisé / prévu, par sport et au total. */
export async function BlocVolumeSemaine() {
  const { lundi, dimanche, totaux } = await chargerVolume();
  const realise = new Map(totaux.realise.parSport.map((x) => [x.sport, x.volume]));
  const prevu = new Map(totaux.prevu.parSport.map((x) => [x.sport, x.volume]));
  const sports = SPORTS_ACTIVITE.filter((s) => realise.has(s) || prevu.has(s));
  return (
    <Bloc titre="Volume de la semaine" description={`Du lundi ${lundi} au dimanche ${dimanche}. Réalisé / prévu.`}>
      {sports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune activité ni séance prévue cette semaine.</p>
      ) : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full text-sm">
            <caption className="sr-only">Heures, km et D+ de la semaine, réalisé puis prévu, par sport et au total</caption>
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="pb-1 text-left font-normal">
                  Sport
                </th>
                <th scope="col" className="pb-1 text-right font-normal">
                  h
                </th>
                <th scope="col" className="pb-1 text-right font-normal">
                  km
                </th>
                <th scope="col" className="pb-1 text-right font-normal">
                  D+ (m)
                </th>
              </tr>
            </thead>
            <tbody>
              {sports.map((s) => (
                <Ligne key={s} libelle={LIBELLES_SPORT[s]} sport={s} r={realise.get(s) ?? vide} p={prevu.get(s) ?? vide} />
              ))}
              <Ligne libelle="Total" sport={null} r={totaux.realise.total} p={totaux.prevu.total} />
            </tbody>
          </table>
        </div>
      )}
    </Bloc>
  );
}
