import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { ActionsModele } from "@/components/seances/actions-modele";
import { PastilleType } from "@/components/theme/pastille-type";
import { buttonVariants } from "@/components/ui/button";
import { hm, kmCourt } from "@/lib/calendrier/vue";
import { libelleSport } from "@/lib/fit/sport";
import { lireModeles } from "@/lib/seances/lecture";
import { estBloc } from "@/lib/seances/structure";
import { toutesLesEtiquettes } from "@/lib/seances/types";
import { varSport } from "@/lib/theme/palette";

export const metadata: Metadata = { title: "Séances types · App d'entraînement" };

export default async function SeancesTypes({ searchParams }: PageProps<"/seances-types">) {
  const { etiquette } = await searchParams;
  const modeles = await lireModeles();
  const etiquettes = toutesLesEtiquettes(modeles);
  const choisie = typeof etiquette === "string" && etiquettes.includes(etiquette) ? etiquette : null;
  const visibles = choisie ? modeles.filter((m) => m.tags.includes(choisie)) : modeles;

  const puce = (href: string, actif: boolean, texte: string) => (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center rounded-full border px-3 text-sm",
        actif ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {texte}
    </Link>
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Séances types</h1>
          <p className="text-sm text-muted-foreground">
            Ta bibliothèque. Glisse une séance type sur un jour du calendrier (ordinateur) pour la prévoir, ou
            choisis-la en créant une séance.
          </p>
        </div>
        <Link href="/seances-types/nouveau" className={buttonVariants({ size: "lg", className: "min-h-11 px-4" })}>
          Nouvelle séance type
        </Link>
      </header>

      {etiquettes.length > 0 && (
        <nav aria-label="Étiquettes">
          <ul className="flex flex-wrap gap-2">
            <li>{puce("/seances-types", choisie === null, "Toutes")}</li>
            {etiquettes.map((t) => (
              <li key={t}>{puce(`/seances-types?etiquette=${encodeURIComponent(t)}`, choisie === t, t)}</li>
            ))}
          </ul>
        </nav>
      )}

      {visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucune séance type pour le moment. Crée-en une, ou utilise « Enregistrer comme modèle » dans l&apos;éditeur
          d&apos;une séance prévue.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibles.map((m) => {
            const nbEtapes = m.structure?.elements.reduce((n, e) => n + (estBloc(e) ? e.etapes.length * e.repetitions : 1), 0) ?? 0;
            return (
              <li key={m.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] bg-card p-3" style={{ borderColor: varSport(m.sport) }}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-medium">{m.nom}</h2>
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                      {libelleSport(m.sport, m.sousSport)}
                      <PastilleType type={m.type} />
                    </p>
                  </div>
                  <p className="text-sm tabular-nums">
                    {[m.dureeS ? hm(m.dureeS) : null, m.distanceM ? kmCourt(m.distanceM) : null, nbEtapes ? `${nbEtapes} étapes` : "séance simple"]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {m.notes && <p className="line-clamp-2 text-sm text-muted-foreground">{m.notes}</p>}
                {m.tags.length > 0 && (
                  <ul className="flex flex-wrap gap-1" aria-label="Étiquettes">
                    {m.tags.map((t) => (
                      <li key={t} className="rounded-full border px-2 py-0.5 text-xs">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
                <ActionsModele id={m.id} nom={m.nom} />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
