import Link from "next/link";
import { AvertissementCle } from "@/components/garmin/avertissement-cle";
import { BoutonSynchro } from "@/components/garmin/bouton-synchro";
import { Bloc } from "@/components/tableau-de-bord/bloc";
import { Badge } from "@/components/ui/badge";
import { libelleDateCourse, libelleSemainesEtJours } from "@/lib/courses/compte-a-rebours";
import { libelleEtatImport, pourcentImport } from "@/lib/garmin/import-historique";
import { formaterMoment, LIBELLES_STATUT, resumeSynchro, statutSynchro } from "@/lib/garmin/etat-synchro";
import { chargerCoursesSynchro } from "@/lib/tableau-de-bord/chargement.server";

/** 7. Comptes à rebours des courses et état de la dernière synchro Garmin. */
export async function BlocCoursesSynchro() {
  const { jour, courses, synchro, cle, importEnCours } = await chargerCoursesSynchro();
  const statut = synchro ? statutSynchro(synchro) : null;
  return (
    <Bloc titre="Courses et synchro">
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune course à venir.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {courses.map((c) => (
            <li key={`${c.nom}-${c.date}`} className="flex items-start justify-between gap-3 py-2">
              <div className="flex min-w-0 flex-col">
                <span className="font-medium">{c.nom}</span>
                <span className="text-sm text-muted-foreground">
                  {libelleDateCourse(c)}
                  {c.objectif ? ` · ${c.objectif}` : ""}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant={c.priorite === "A" ? "default" : "outline"}>Priorité {c.priorite}</Badge>
                <span className="text-right text-sm tabular-nums">{libelleSemainesEtJours(c.date, jour)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 border-t pt-3">
        <h3 className="text-sm font-medium">Synchro Garmin</h3>
        <AvertissementCle etat={cle} />
        <p className="text-sm">
          {synchro
            ? `Dernière synchro : ${formaterMoment(synchro.debut)} (${synchro.declencheur === "cron" ? "automatique" : "manuelle"}).`
            : "Aucune synchro pour le moment. Elle a lieu chaque matin vers 6 h (7 h l'été)."}
        </p>
        {synchro && statut && (
          <p className={statut === "ok" ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
            {LIBELLES_STATUT[statut]} · {resumeSynchro(synchro)}
          </p>
        )}
        {cle.statut === "ok" && (
          <p className="text-xs text-muted-foreground">
            Clé Garmin valide jusqu&apos;au {cle.date} ({cle.joursRestants} jours).
          </p>
        )}
        {cle.statut === "inconnue" && (
          <p className="text-xs text-muted-foreground">
            Date d&apos;expiration de la clé non saisie (
            <Link href="/parametres#garmin" className="underline-offset-4 hover:underline">
              Paramètres
            </Link>
            ).
          </p>
        )}
        {importEnCours && (
          <p className="text-sm">
            Import de l&apos;historique : {pourcentImport(importEnCours)} % · {libelleEtatImport(importEnCours)}{" "}
            <Link href="/parametres#garmin" className="underline-offset-4 hover:underline">
              Voir
            </Link>
          </p>
        )}
        <BoutonSynchro />
      </div>
    </Bloc>
  );
}
