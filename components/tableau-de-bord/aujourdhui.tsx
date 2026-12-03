import Link from "next/link";
import { CartePrevueContenu, CarteRealiseeCalendrier } from "@/components/calendrier/cartes";
import { Bloc } from "@/components/tableau-de-bord/bloc";
import { nomJour } from "@/lib/calendrier/semaines";
import { chargerAujourdhui } from "@/lib/tableau-de-bord/chargement.server";

/** 1. Séances prévues du jour (cartes du calendrier, cliquables). */
export async function BlocAujourdhui() {
  const { jour, prevues, realisees } = await chargerAujourdhui();
  const aucunePrevue = prevues.length === 0 && !realisees.some((r) => r.prevu);
  return (
    <Bloc titre="Aujourd'hui" description={`${nomJour(jour)} ${jour}`}>
      {aucunePrevue && <p className="text-sm text-muted-foreground">Aucune séance prévue.</p>}
      {(prevues.length > 0 || realisees.length > 0) && (
        <ul className="flex flex-col gap-2">
          {realisees.map((c) => (
            <li key={`r-${c.id}`}>
              <CarteRealiseeCalendrier carte={c} />
            </li>
          ))}
          {prevues.map((c) => (
            <li key={`p-${c.id}`}>
              <CartePrevueContenu carte={c} />
            </li>
          ))}
        </ul>
      )}
      <Link
        href={`/calendrier?vue=jour&date=${jour}`}
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Voir la journée au calendrier
      </Link>
    </Bloc>
  );
}
