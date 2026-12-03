import type { Metadata } from "next";
import Link from "next/link";
import { EditeurSeance } from "@/components/seances/editeur";
import { aujourdhui, estDateValide } from "@/lib/dates";
import { lireModele, lireModeles, lireZonesSeance } from "@/lib/seances/lecture";
import { donneesDeModele, donneesVides } from "@/lib/seances/types";
import { varSport } from "@/lib/theme/palette";

export const metadata: Metadata = { title: "Nouvelle séance · App d'entraînement" };

export default async function NouvelleSeance({ searchParams }: PageProps<"/calendrier/seance/nouvelle">) {
  const params = await searchParams;
  const jour = aujourdhui();
  const date = typeof params.date === "string" && estDateValide(params.date) ? params.date : jour;
  const [modele, modeles] = await Promise.all([
    typeof params.modele === "string" ? lireModele(params.modele) : null,
    lireModeles(),
  ]);
  const initial = modele ? { ...donneesDeModele(modele, date), tags: [] } : donneesVides(date);
  const zones = await lireZonesSeance(initial.sport, date);
  const retour = `/calendrier?date=${date}`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href={retour} className="text-sm text-muted-foreground hover:text-foreground">
          ← Calendrier
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nouvelle séance</h1>
        {modele && <p className="text-sm text-muted-foreground">À partir de la séance type « {modele.nom} ».</p>}
      </header>
      {!modele && modeles.length > 0 && (
        <details className="rounded-xl border p-3">
          <summary className="min-h-8 cursor-pointer text-sm font-medium">Partir d&apos;une séance type</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {modeles.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/calendrier/seance/nouvelle?date=${date}&modele=${m.id}`}
                  className="flex min-h-11 items-center rounded-md border-l-4 px-3 text-sm hover:bg-muted"
                  style={{ borderLeftColor: varSport(m.sport) }}
                >
                  {m.nom}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      <EditeurSeance mode="prevue" id={null} initial={initial} zonesInitiales={zones} retour={retour} aujourdhui={jour} />
    </main>
  );
}
