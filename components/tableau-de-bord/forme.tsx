import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { Bloc } from "@/components/tableau-de-bord/bloc";
import { BoutonInfo } from "@/components/tableau-de-bord/bouton-info";
import { GraphiqueForme } from "@/components/tableau-de-bord/graphique-forme";
import { ecartSigne, entier } from "@/lib/tableau-de-bord/affichage";
import { chargerForme } from "@/lib/tableau-de-bord/chargement.server";
import { EXPLICATIONS_MESURE, NOMS_MESURE, SIGLES_MESURE, type Sens, type Tuile } from "@/lib/tableau-de-bord/forme";

const FLECHES: Record<Sens, typeof ArrowUp> = { hausse: ArrowUp, baisse: ArrowDown, stable: ArrowRight };
const SENS: Record<Sens, string> = { hausse: "en hausse", baisse: "en baisse", stable: "stable" };

function TuileForme({ tuile, repere }: { tuile: Tuile; repere?: string }) {
  const nom = NOMS_MESURE[tuile.mesure];
  const Fleche = tuile.ecart ? FLECHES[tuile.ecart.sens] : null;
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border p-2.5 sm:p-3">
      <span className="flex flex-col text-xs font-medium sm:flex-row sm:items-center sm:gap-1.5 sm:text-sm">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: `var(--serie-${tuile.mesure})` }} />
          {nom}
        </span>
        <span className="font-normal text-muted-foreground">{SIGLES_MESURE[tuile.mesure]}</span>
      </span>
      <span className="flex items-center justify-between gap-1">
        <span className="text-2xl font-semibold tabular-nums sm:text-3xl">{entier(tuile.valeur)}</span>
        <BoutonInfo titre={`${nom} (${SIGLES_MESURE[tuile.mesure]})`} texte={EXPLICATIONS_MESURE[tuile.mesure]} />
      </span>
      {tuile.ecart && Fleche ? (
        <span
          className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums"
          title={`Écart avec le ${tuile.ecart.depuis}`}
        >
          <Fleche aria-hidden className="size-3.5 shrink-0" />
          <span className="sr-only">{SENS[tuile.ecart.sens]}, </span>
          {ecartSigne(tuile.ecart)} en 7 j
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">écart sur 7 j : —</span>
      )}
      {repere && <span className="text-xs">Repère : {repere}</span>}
    </div>
  );
}

/** 2. Forme, fatigue, fraîcheur (daily_metrics, total tous sports). */
export async function BlocForme({ className }: { className?: string }) {
  const { tuiles, points, courses, seancesSansCharge } = await chargerForme();
  return (
    <Bloc
      titre="Forme, fatigue, fraîcheur"
      className={className}
      description={
        tuiles?.ancienne
          ? `Tous sports. Dernière valeur : ${tuiles.date} (pas encore mise à jour aujourd'hui).`
          : "Tous sports, valeurs d'aujourd'hui."
      }
    >
      {!tuiles ? (
        <p className="text-sm text-muted-foreground">
          Pas encore de valeurs : elles apparaissent après le calcul de la charge (synchro ou « Recalculer toute la charge »
          dans Paramètres).
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {tuiles.tuiles.map((t) => (
              <TuileForme key={t.mesure} tuile={t} repere={t.mesure === "tsb" ? tuiles.repere : undefined} />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Repère de fraîcheur : plus de +5 « frais », de −10 à +5 « neutre », de −30 à −10 « en charge », moins de −30
            « très chargé ».
          </p>
          <GraphiqueForme points={points} courses={courses} />
          <p className="text-xs text-muted-foreground">
            90 derniers jours en trait plein; en pointillé, projection sur 14 jours calculée seulement à partir des séances
            prévues (0 les jours sans séance; aujourd&apos;hui, les séances pas encore réalisées s&apos;ajoutent à la charge
            réelle).
            {seancesSansCharge > 0 &&
              ` ${seancesSansCharge} séance${seancesSansCharge > 1 ? "s" : ""} prévue${seancesSansCharge > 1 ? "s" : ""} sans charge estimée ${seancesSansCharge > 1 ? "sont comptées" : "est comptée"} 0.`}
          </p>
        </>
      )}
    </Bloc>
  );
}
