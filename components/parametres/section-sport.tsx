import { TableauZones } from "@/components/parametres/tableau-zones";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { lignesSeuil, NOMS_SPORT } from "@/lib/seuils/affichage";
import type { SeuilsDuSport } from "@/lib/seuils/organiser";
import type { SeuilAvecZones } from "@/lib/seuils/types";
import type { SportParametres } from "@/lib/seuils/validation";

function ListeSeuils({ sport, seuil }: { sport: SportParametres; seuil: SeuilAvecZones["seuil"] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {lignesSeuil(sport, seuil).map((l) => (
        <div key={l.libelle} className="contents">
          <dt className="text-muted-foreground">{l.libelle}</dt>
          <dd className="tabular-nums">{l.valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Seuils en vigueur, zones et historique d'un sport. */
export function SectionSport({
  sport,
  donnees,
  date,
}: {
  sport: SportParametres;
  donnees: SeuilsDuSport;
  date: string;
}) {
  const { enVigueur, historique } = donnees;
  return (
    <Card id={sport}>
      <CardHeader>
        <CardTitle className="text-lg">{NOMS_SPORT[sport]}</CardTitle>
        <CardDescription>
          {enVigueur ? (
            <>En vigueur depuis le {enVigueur.seuil.dateEffet}</>
          ) : (
            <>Aucun seuil en vigueur aujourd&apos;hui.</>
          )}
          {sport === "course" && " · vaut aussi pour le trail et la randonnée"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {enVigueur && (
          <>
            <ListeSeuils sport={sport} seuil={enVigueur.seuil} />
            <TableauZones type="fc" zones={enVigueur.zones.fc} />
            <TableauZones type="allure" zones={enVigueur.zones.allure} />
            <TableauZones
              type="puissance"
              zones={enVigueur.zones.puissance}
              ftpW={enVigueur.seuil.ftpW}
            />
            {sport === "natation" && (
              <p className="text-sm text-muted-foreground">
                Pas de zones FC en natation. La charge viendra de la CSS une fois mesurée, sinon
                du session-RPE.
              </p>
            )}
          </>
        )}

        {historique.length > 0 && (
          <details className="group rounded-lg border">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
              Historique ({historique.length})
            </summary>
            <ol className="flex flex-col divide-y border-t">
              {historique.map((h) => {
                const aVenir = h.seuil.dateEffet > date;
                const actuel = h.seuil.id === enVigueur?.seuil.id;
                return (
                  <li key={h.seuil.id} className="flex flex-col gap-2 px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium tabular-nums">{h.seuil.dateEffet}</span>
                      {actuel && <Badge variant="secondary">en vigueur</Badge>}
                      {aVenir && <Badge variant="outline">à venir</Badge>}
                      {h.zones.fc.some((z) => z.estimee) && (
                        <Badge variant="attention">FC estimée</Badge>
                      )}
                    </div>
                    {h.seuil.source && (
                      <p className="text-xs text-muted-foreground">{h.seuil.source}</p>
                    )}
                    <ListeSeuils sport={sport} seuil={h.seuil} />
                    {h.seuil.notes && <p className="text-xs text-muted-foreground">{h.seuil.notes}</p>}
                  </li>
                );
              })}
            </ol>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
