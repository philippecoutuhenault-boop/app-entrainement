import type { Metadata } from "next";
import { Calendrier } from "@/components/calendrier/calendrier";
import { lireDonneesCharge } from "@/lib/charge/lecture.server";
import { estimerChargeSeance } from "@/lib/charge/seances";
import { aujourdhui, ajouterJours } from "@/lib/dates";
import { lireParametresCalendrier, naviguer, nomJour, nomMois, periodeVue, type Vue } from "@/lib/calendrier/semaines";
import { lundisDe, versCartePrevue, versCarteRealisee } from "@/lib/calendrier/vue";
import { lireActivitesCalendrier, lireModeles, lireSeancesPrevues } from "@/lib/seances/lecture";

export const metadata: Metadata = { title: "Calendrier · App d'entraînement" };

const lien = (vue: Vue, date: string) => `/calendrier?vue=${vue}&date=${date}`;

export default async function PageCalendrier({ searchParams }: PageProps<"/calendrier">) {
  const params = await searchParams; // accès dynamique avant de lire l'heure
  const jour = aujourdhui();
  const { vue, date } = lireParametresCalendrier(params, jour);
  const { debut, fin } = periodeVue(vue, date);
  const [prevues, activites, modeles, donneesCharge] = await Promise.all([
    lireSeancesPrevues(debut, fin),
    lireActivitesCalendrier(debut, fin),
    lireModeles(),
    lireDonneesCharge(),
  ]);

  const jours: string[] = [];
  for (let j = debut; j <= fin; j = ajouterJours(j, 1)) jours.push(j);
  const titre =
    vue === "mois" ? nomMois(date) : vue === "semaine" ? `Semaine du ${debut}` : `${nomJour(date)} ${date}`;

  return (
    <main className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-4 px-4 py-6">
      <Calendrier
        vue={vue}
        titre={titre}
        aujourdhui={jour}
        moisCourant={vue === "mois" ? date.slice(0, 7) : null}
        lundis={lundisDe(debut, fin)}
        jours={jours}
        prevues={prevues.map((s) => versCartePrevue(s, estimerChargeSeance(s, donneesCharge)))}
        realisees={activites.map(versCarteRealisee)}
        modeles={modeles.map((m) => ({
          id: m.id,
          nom: m.nom,
          sport: m.sport,
          type: m.type,
          dureeS: m.dureeS,
          distanceM: m.distanceM,
          tags: m.tags,
        }))}
        liens={{
          precedent: lien(vue, naviguer(vue, date, -1)),
          suivant: lien(vue, naviguer(vue, date, 1)),
          aujourdhui: lien(vue, jour),
          // Vue jour : aujourd'hui s'il est dans la période affichée, sinon la date affichée.
          jour: lien("jour", vue !== "jour" && jour >= debut && jour <= fin ? jour : date),
          semaine: lien("semaine", date),
          mois: lien("mois", date),
        }}
      />
      <p className="text-xs text-muted-foreground">
        Prévu : carte claire avec contour · Réalisé : carte pleine. Couleur de la carte = sport; pastille = type de
        séance. Totaux du lundi au dimanche (h:mm, km, D+, charge). Charge : unité TSS (1 h au seuil = 100), estimée pour
        le prévu; « ? » = inconnue, « ≥ » = une partie des séances n&apos;a pas de charge connue.
      </p>
    </main>
  );
}
