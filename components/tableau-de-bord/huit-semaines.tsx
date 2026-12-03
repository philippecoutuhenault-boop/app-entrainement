import { Bloc } from "@/components/tableau-de-bord/bloc";
import { GraphiqueSemaines, type PointSemaine } from "@/components/tableau-de-bord/graphique-semaines";
import { chargeTotale, heuresMinutes } from "@/lib/tableau-de-bord/affichage";
import { chargerHuitSemaines } from "@/lib/tableau-de-bord/chargement.server";
import { groupesPresents } from "@/lib/tableau-de-bord/semaines";
import { LIBELLES_GROUPE_SPORT, type GroupeCouleurSport } from "@/lib/theme/palette";

/** Libellés courts pour la légende. */
const COURTS: Partial<Record<GroupeCouleurSport, string>> = { velo: "Vélo" };

/** 6. Les 8 dernières semaines : volume (heures) par sport et charge de chaque semaine. */
export async function BlocHuitSemaines({ className }: { className?: string }) {
  const semaines = await chargerHuitSemaines();
  const groupes = groupesPresents(semaines).map((g) => ({ groupe: g, libelle: COURTS[g] ?? LIBELLES_GROUPE_SPORT[g] }));
  const donnees: PointSemaine[] = semaines.map((s) => ({
    semaine: s.lundi,
    charge: s.charge,
    chargeMinimum: s.chargesInconnues > 0,
    ...Object.fromEntries(groupes.map(({ groupe }) => [groupe, s.heures[groupe]])),
  }));
  return (
    <Bloc
      titre="Les 8 dernières semaines"
      className={className}
      description="Du lundi au dimanche; la dernière est la semaine en cours."
    >
      {groupes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune activité sur les 8 dernières semaines.</p>
      ) : (
        <>
          <GraphiqueSemaines donnees={donnees} groupes={groupes} />
          <details className="text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center text-muted-foreground">Voir les valeurs</summary>
            <table className="w-full text-sm">
              <caption className="sr-only">Heures et charge des 8 dernières semaines</caption>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="text-left font-normal">
                    Semaine du
                  </th>
                  <th scope="col" className="text-right font-normal">
                    Heures
                  </th>
                  <th scope="col" className="text-right font-normal">
                    Charge
                  </th>
                </tr>
              </thead>
              <tbody>
                {semaines.map((s) => (
                  <tr key={s.lundi}>
                    <th scope="row" className="py-1 text-left font-normal tabular-nums">
                      {s.lundi}
                    </th>
                    <td className="py-1 text-right tabular-nums">{heuresMinutes(s.heuresTotal)}</td>
                    <td className="py-1 text-right tabular-nums">{chargeTotale(s.charge, s.chargesInconnues)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </Bloc>
  );
}
