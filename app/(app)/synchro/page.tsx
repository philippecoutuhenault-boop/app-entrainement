import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { AvertissementCle } from "@/components/garmin/avertissement-cle";
import { BoutonSynchro } from "@/components/garmin/bouton-synchro";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { lireExpirationCle } from "@/lib/garmin/cle";
import { formaterMoment, LIBELLES_STATUT, statutSynchro } from "@/lib/garmin/etat-synchro";
import { cleGarminConfiguree } from "@/lib/garmin/serveur";
import { lireDerniereSynchro } from "@/lib/garmin/synchro.server";

export const metadata: Metadata = { title: "État de la synchro · App d'entraînement" };
export const dynamic = "force-dynamic";

function Ligne({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
      <dt className="text-muted-foreground">{libelle}</dt>
      <dd className="font-medium tabular-nums">{children}</dd>
    </div>
  );
}

export default async function EtatSynchro() {
  const [{ date: expiration, etat }, r] = await Promise.all([lireExpirationCle(), lireDerniereSynchro()]);
  const statut = r ? statutSynchro(r) : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">État de la synchro</h1>
        <p className="text-sm text-muted-foreground">
          Synchro Garmin automatique chaque matin vers 6 h (7 h l&apos;été) : activités (.FIT) et
          santé (VFC, FC au repos, sommeil, Body Battery, stress) des 3 derniers jours.
        </p>
      </header>

      {statut === "cle-refusee" && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>
            {LIBELLES_STATUT["cle-refusee"]}. Crée une nouvelle clé dans Garmin Connect, mets-la dans
            GARMIN_API_KEY (Vercel), puis sa date d&apos;expiration dans{" "}
            <Link href="/parametres#garmin" className="underline">
              Paramètres
            </Link>
            .
          </p>
        </div>
      )}

      <AvertissementCle etat={etat} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dernière synchro</CardTitle>
        </CardHeader>
        <CardContent>
          {!r || !statut ? (
            <p className="text-sm text-muted-foreground">Aucune synchro pour le moment.</p>
          ) : (
            <dl className="divide-y text-sm">
              <Ligne libelle="Date">
                {formaterMoment(r.debut)} ({r.declencheur === "cron" ? "automatique" : "manuelle"})
              </Ligne>
              <Ligne libelle="Résultat">
                <span className={statut === "ok" ? undefined : "text-destructive"}>{LIBELLES_STATUT[statut]}</span>
              </Ligne>
              {r.periode.debut && (
                <Ligne libelle="Période">
                  {r.periode.debut} → {r.periode.fin}
                </Ligne>
              )}
              <Ligne libelle="Activités ajoutées">{r.activites.ajoutees}</Ligne>
              <Ligne libelle="Doublons ignorés (déjà importés)">{r.activites.doublons}</Ligne>
              <Ligne libelle="Activités déjà synchronisées">{r.activites.dejaSynchronisees}</Ligne>
              <Ligne libelle="Journées de santé ajoutées">{r.journees.ajoutees}</Ligne>
              <Ligne libelle="Journées de santé mises à jour">{r.journees.misesAJour}</Ligne>
            </dl>
          )}
        </CardContent>
      </Card>

      {r && r.erreurs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Erreurs</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-destructive">
              {r.erreurs.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Clé Garmin</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y text-sm">
            <Ligne libelle="GARMIN_API_KEY">{cleGarminConfiguree() ? "configurée" : "absente"}</Ligne>
            <Ligne libelle="Date d'expiration">
              {expiration ?? (
                <Link href="/parametres#garmin" className="underline">
                  à saisir dans Paramètres
                </Link>
              )}
            </Ligne>
          </dl>
        </CardContent>
      </Card>

      <BoutonSynchro />
    </main>
  );
}
