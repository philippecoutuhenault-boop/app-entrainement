import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Bloc } from "@/components/tableau-de-bord/bloc";
import { BoutonInfo } from "@/components/tableau-de-bord/bouton-info";
import { SEUIL_ALERTE_ACWR, SEUIL_ALERTE_MONOTONIE } from "@/lib/metrics/charge/acwr";
import { chargeTotale, ratio } from "@/lib/tableau-de-bord/affichage";
import { chargerChargeSemaine } from "@/lib/tableau-de-bord/chargement.server";

const nf1 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Repère discret : un fait (valeur au-dessus du seuil), sans couleur de conformité ni conseil. */
function Repere({ seuil }: { seuil: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
      <TriangleAlert aria-hidden className="size-3.5" />
      au-dessus de {nf1.format(seuil)}
    </span>
  );
}

function Ligne({ libelle, valeur, info, repere }: { libelle: string; valeur: string; info?: ReactNode; repere?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5">
      <dt className="flex items-center gap-1 text-sm">
        {libelle}
        {info}
      </dt>
      <dd className="flex items-center gap-2 text-right">
        {repere}
        <span className="text-lg font-semibold tabular-nums">{valeur}</span>
      </dd>
    </div>
  );
}

/** 3. Charge réalisée et prévue de la semaine, ACWR et monotonie des 7 derniers jours. */
export async function BlocChargeSemaine() {
  const { lundi, dimanche, realisee, prevue, indicateurs, jour } = await chargerChargeSemaine();
  return (
    <Bloc titre="Charge de la semaine" description={`Du lundi ${lundi} au dimanche ${dimanche}, unité TSS (1 h au seuil = 100).`}>
      <dl className="flex flex-col divide-y">
        <Ligne libelle="Réalisée" valeur={chargeTotale(realisee.charge, realisee.incompletes)} />
        <Ligne libelle="Prévue" valeur={chargeTotale(prevue.charge, prevue.incompletes)} />
      </dl>
      {(realisee.incompletes > 0 || prevue.incompletes > 0) && (
        <p className="text-xs text-muted-foreground">« ≥ » : une partie des séances n&apos;a pas de charge connue.</p>
      )}
      <h3 className="pt-1 text-sm font-medium">
        Sur les 7 derniers jours
        {indicateurs && indicateurs.date !== jour && (
          <span className="font-normal text-muted-foreground"> (valeurs du {indicateurs.date})</span>
        )}
      </h3>
      <dl className="flex flex-col divide-y">
        <Ligne
          libelle="ACWR"
          valeur={ratio(indicateurs?.acwr ?? null)}
          info={
            <BoutonInfo
              titre="ACWR"
              texte="Charge moyenne des 7 derniers jours divisée par la charge moyenne des 28 derniers jours. Au-dessus de 1, la semaine récente est plus chargée que le mois."
            />
          }
          repere={indicateurs?.acwrAuDessus ? <Repere seuil={SEUIL_ALERTE_ACWR} /> : null}
        />
        <Ligne
          libelle="Monotonie"
          valeur={ratio(indicateurs?.monotonie ?? null)}
          info={
            <BoutonInfo
              titre="Monotonie"
              texte="Charge moyenne par jour des 7 derniers jours divisée par son écart-type. Elle est élevée quand les journées se ressemblent, repos compris."
            />
          }
          repere={indicateurs?.monotonieAuDessus ? <Repere seuil={SEUIL_ALERTE_MONOTONIE} /> : null}
        />
      </dl>
      <p className="text-xs text-muted-foreground">« — » : pas encore calculable (moins de 28 jours de données, ou charge identique chaque jour).</p>
    </Bloc>
  );
}
