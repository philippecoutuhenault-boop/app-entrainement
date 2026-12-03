"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, ClipboardPaste, Copy, Plus } from "lucide-react";
import { cn } from "cn";
import { BibliothequeCalendrier, type ModeleCarte } from "@/components/calendrier/bibliotheque";
import { CartePrevueContenu, CartePrevueGlissable, CarteRealiseeCalendrier } from "@/components/calendrier/cartes";
import { useSemaineCopiee } from "@/components/calendrier/presse-papier";
import { TotauxSemaineCalendrier } from "@/components/calendrier/totaux-semaine";
import { buttonVariants } from "@/components/ui/button";
import { ajouterJours } from "@/lib/dates";
import { nomJour, type Vue } from "@/lib/calendrier/semaines";
import {
  deplacerCarte,
  prevuesDuJour,
  prevuesNonLiees,
  realiseesDuJour,
  totauxDesSemaines,
  type CartePrevue,
  type CarteRealisee,
} from "@/lib/calendrier/vue";
import { copierSemaine, creerDepuisModele, deplacerSeancePrevue } from "@/lib/seances/actions";

export interface ProprietesCalendrier {
  vue: Vue;
  titre: string;
  aujourdhui: string;
  /** Mois affiché (AAAA-MM) en vue mois : les autres jours sont atténués. */
  moisCourant: string | null;
  lundis: string[];
  /** Jours affichés (vue jour : un seul). */
  jours: string[];
  prevues: CartePrevue[];
  realisees: CarteRealisee[];
  modeles: ModeleCarte[];
  /** Option de Paramètres « Afficher le taux de réalisation » (désactivée par défaut). */
  afficherTaux: boolean;
  liens: { precedent: string; suivant: string; aujourdhui: string; jour: string; semaine: string; mois: string };
}

const lienNouvelle = (date: string) => `/calendrier/seance/nouvelle?date=${date}`;

/* ---------- Jour (grille du bureau) ---------- */

function JourGrille({
  date,
  prevues,
  realisees,
  aujourdhui,
  attenue,
  hauteurMin,
}: {
  date: string;
  prevues: CartePrevue[];
  realisees: CarteRealisee[];
  aujourdhui: string;
  attenue: boolean;
  hauteurMin: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `jour:${date}` });
  const estAujourdhui = date === aujourdhui;
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group/jour flex min-w-0 flex-col gap-1.5 border-r p-1.5",
        hauteurMin,
        attenue && "bg-muted/40",
        isOver && "bg-muted ring-2 ring-foreground/30 ring-inset",
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className={cn("text-xs", attenue ? "text-muted-foreground" : "text-foreground")}>
          <span className="sr-only">{date} · </span>
          <span aria-hidden className="mr-1 text-muted-foreground">{nomJour(date)}</span>
          <span
            aria-current={estAujourdhui ? "date" : undefined}
            className={cn(
              "inline-flex size-6 items-center justify-center rounded-full tabular-nums",
              estAujourdhui && "bg-foreground font-semibold text-background",
            )}
          >
            {Number(date.slice(8))}
          </span>
        </span>
        <Link
          href={lienNouvelle(date)}
          aria-label={`Nouvelle séance le ${date}`}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-0 group-hover/jour:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
        >
          <Plus className="size-4" />
        </Link>
      </div>
      {prevues.map((c) => (
        <CartePrevueGlissable key={c.id} carte={c} />
      ))}
      {realisees.map((c) => (
        <CarteRealiseeCalendrier key={c.id} carte={c} />
      ))}
    </div>
  );
}

/* ---------- Copier / coller une semaine ---------- */

function BoutonsCopie({
  lundi,
  copiee,
  onCopier,
  onColler,
  occupe,
}: {
  lundi: string;
  copiee: string | null;
  onCopier: () => void;
  onColler: () => void;
  occupe: boolean;
}) {
  const petit = buttonVariants({ variant: "outline", size: "sm", className: "min-h-9 w-full justify-start" });
  return (
    <div className="flex flex-col gap-1">
      <button type="button" className={petit} onClick={onCopier} disabled={occupe} aria-label={`Copier la semaine du ${lundi}`}>
        <Copy aria-hidden /> {copiee === lundi ? "Semaine copiée" : "Copier la semaine"}
      </button>
      {copiee && copiee !== lundi && (
        <button type="button" className={petit} onClick={onColler} disabled={occupe} aria-label={`Coller la semaine du ${copiee} dans celle du ${lundi}`}>
          <ClipboardPaste aria-hidden /> Coller ici
        </button>
      )}
    </div>
  );
}

/* ---------- Calendrier ---------- */

/**
 * Calendrier inspiré de TrainingPeaks : semaines du lundi au dimanche, prévu
 * (carte claire avec contour) et réalisé (carte pleine) côte à côte, sans
 * couleur de conformité; totaux de chaque semaine à droite. Glisser-déposer
 * sur ordinateur; liste verticale par jour sur téléphone.
 */
export function Calendrier(p: ProprietesCalendrier) {
  const router = useRouter();
  const [cartes, setCartes] = useState(p.prevues);
  const [sourceCartes, setSourceCartes] = useState(p.prevues);
  if (p.prevues !== sourceCartes) {
    // Nouvelles données du serveur (navigation ou rafraîchissement) : elles remplacent l'affichage optimiste.
    setSourceCartes(p.prevues);
    setCartes(p.prevues);
  }
  const [actif, setActif] = useState<{ genre: "seance" | "modele"; id: string } | null>(null);
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [occupe, demarrer] = useTransition();
  const [copiee, setCopiee] = useSemaineCopiee();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );

  // Les totaux comptent toutes les séances prévues; les cartes, seulement celles qui ne sont pas liées.
  const totaux = totauxDesSemaines(p.lundis, cartes, p.realisees);
  const cartesAffichees = prevuesNonLiees(cartes, p.realisees);
  const totauxDe = (lundi: string) => totaux.find((t) => t.lundi === lundi)!;

  const signaler = (texte: string, erreur = false) => setMessage({ texte, erreur });

  const surDebut = (e: DragStartEvent) => {
    const d = e.active.data.current as { genre: "seance" | "modele"; id: string } | undefined;
    setActif(d ?? null);
  };

  const surFin = (e: DragEndEvent) => {
    setActif(null);
    const d = e.active.data.current as { genre: "seance" | "modele"; id: string } | undefined;
    const cible = e.over?.id;
    if (!d || typeof cible !== "string" || !cible.startsWith("jour:")) return;
    const date = cible.slice(5);
    if (d.genre === "seance") {
      const avant = cartes.find((c) => c.id === d.id);
      if (!avant || avant.date === date) return;
      setCartes(deplacerCarte(cartes, d.id, date));
      demarrer(async () => {
        const r = await deplacerSeancePrevue(d.id, date);
        if (!r.ok) {
          setCartes(sourceCartes);
          signaler(r.message, true);
        } else signaler(`« ${avant.titre} » déplacée au ${date}.`);
        router.refresh();
      });
    } else {
      demarrer(async () => {
        const r = await creerDepuisModele(d.id, date);
        signaler(r.ok ? `Séance prévue le ${date}.` : r.message, !r.ok);
        router.refresh();
      });
    }
  };

  const coller = (lundi: string) => {
    if (!copiee) return;
    const nb = cartes.filter((c) => c.date >= copiee && c.date <= ajouterJours(copiee, 6)).length;
    const texte =
      nb > 0
        ? `Ajouter les ${nb} séance(s) de la semaine du ${copiee} à la semaine du ${lundi} ? Les séances déjà prévues restent.`
        : `Copier les séances prévues de la semaine du ${copiee} dans la semaine du ${lundi} ? Les séances déjà prévues restent.`;
    if (!window.confirm(texte)) return;
    demarrer(async () => {
      const r = await copierSemaine(copiee, lundi);
      signaler(r.ok ? `${r.nb ?? 0} séance(s) copiée(s) dans la semaine du ${lundi}.` : r.message, !r.ok);
      router.refresh();
    });
  };

  const copier = (lundi: string) => {
    setCopiee(lundi);
    signaler(`Semaine du ${lundi} copiée. Va à une autre semaine et choisis « Coller ici ».`);
  };

  const carteActive = actif?.genre === "seance" ? cartes.find((c) => c.id === actif.id) : null;
  const modeleActif = actif?.genre === "modele" ? p.modeles.find((m) => m.id === actif.id) : null;
  const grille = p.vue !== "jour";
  const hauteurMin = p.vue === "mois" ? "min-h-28" : "min-h-56";

  return (
    <div className="flex flex-col gap-4">
      {/* En-tête : navigation et vues */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Link href={p.liens.precedent} aria-label="Période précédente" className={buttonVariants({ variant: "outline", size: "icon-lg", className: "size-11" })}>
            <ChevronLeft />
          </Link>
          <Link href={p.liens.suivant} aria-label="Période suivante" className={buttonVariants({ variant: "outline", size: "icon-lg", className: "size-11" })}>
            <ChevronRight />
          </Link>
          <Link href={p.liens.aujourdhui} className={buttonVariants({ variant: "outline", size: "lg", className: "min-h-11 px-3" })}>
            Aujourd&apos;hui
          </Link>
          <h1 className="ml-2 text-lg font-semibold tracking-tight sm:text-xl">{p.titre}</h1>
        </div>
        <nav aria-label="Vue du calendrier" className="flex gap-1">
          {(
            [
              ["jour", "Jour"],
              ["semaine", "Semaine"],
              ["mois", "Mois"],
            ] as const
          ).map(([v, libelle]) => (
            <Link
              key={v}
              href={p.liens[v]}
              aria-current={p.vue === v ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full border px-3 text-sm",
                p.vue === v ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
                v === "jour" && "md:hidden",
              )}
            >
              {libelle}
            </Link>
          ))}
        </nav>
      </div>

      <p aria-live="polite" className="min-h-5 text-sm">
        {occupe ? <span className="text-muted-foreground">Enregistrement…</span> : message && <span className={message.erreur ? "text-destructive" : undefined}>{message.texte}</span>}
      </p>

      <DndContext sensors={sensors} onDragStart={surDebut} onDragEnd={surFin} onDragCancel={() => setActif(null)}>
        {/* Bureau : grille 7 jours + totaux, bibliothèque à droite */}
        {grille && (
          <div className="hidden gap-4 md:grid lg:grid-cols-[1fr_14rem]">
            <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
              <div className="min-w-[56rem]">
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))_11rem] border-b bg-muted/50 text-xs font-medium text-muted-foreground">
                  {["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche", "Totaux"].map((j) => (
                    <div key={j} className="border-r px-2 py-1.5 last:border-r-0">
                      {j}
                    </div>
                  ))}
                </div>
                {p.lundis.map((lundi) => (
                  <div key={lundi} className="grid grid-cols-[repeat(7,minmax(0,1fr))_11rem] border-b last:border-b-0">
                    {Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i)).map((date) => (
                      <JourGrille
                        key={date}
                        date={date}
                        prevues={prevuesDuJour(cartesAffichees, date)}
                        realisees={realiseesDuJour(p.realisees, date)}
                        aujourdhui={p.aujourdhui}
                        attenue={p.moisCourant !== null && !date.startsWith(p.moisCourant)}
                        hauteurMin={hauteurMin}
                      />
                    ))}
                    <div className="flex flex-col justify-between gap-3 bg-muted/30 p-2">
                      <TotauxSemaineCalendrier totaux={totauxDe(lundi)} afficherTaux={p.afficherTaux} />
                      <BoutonsCopie lundi={lundi} copiee={copiee} onCopier={() => copier(lundi)} onColler={() => coller(lundi)} occupe={occupe} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="hidden lg:block">
              <BibliothequeCalendrier modeles={p.modeles} />
            </div>
          </div>
        )}

        <DragOverlay dropAnimation={null}>
          {carteActive ? (
            <div className="w-40">
              <CartePrevueContenu carte={carteActive} lien={false} />
            </div>
          ) : modeleActif ? (
            <div className="w-40 rounded-md border bg-card px-2 py-1.5 text-sm font-medium shadow-lg">{modeleActif.nom}</div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Téléphone (et vue jour) : liste verticale, un bloc par jour */}
      <div className={cn("flex flex-col gap-4", grille && "md:hidden")}>
        {p.lundis.map((lundi) => {
          const jours = p.jours.filter((j) => j >= lundi && j <= ajouterJours(lundi, 6));
          if (jours.length === 0) return null;
          return (
            <section key={lundi} className="flex flex-col gap-2" aria-label={`Semaine du ${lundi}`}>
              <ol className="flex flex-col gap-2">
                {jours.map((date) => {
                  const prevues = prevuesDuJour(cartesAffichees, date);
                  const realisees = realiseesDuJour(p.realisees, date);
                  const estAujourdhui = date === p.aujourdhui;
                  return (
                    <li key={date} className={cn("rounded-xl border p-3", estAujourdhui && "border-foreground/60")}>
                      <div className="mb-2 flex items-center justify-between">
                        <h2 className="text-sm font-semibold">
                          {nomJour(date)} {date}
                          {estAujourdhui && <span className="ml-2 text-xs font-normal text-muted-foreground">aujourd&apos;hui</span>}
                        </h2>
                        <Link
                          href={lienNouvelle(date)}
                          aria-label={`Nouvelle séance le ${date}`}
                          className={buttonVariants({ variant: "outline", size: "icon-lg", className: "size-11" })}
                        >
                          <Plus />
                        </Link>
                      </div>
                      {prevues.length === 0 && realisees.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Rien de prévu.</p>
                      ) : (
                        <div className="flex flex-col gap-2 [&_.text-sm]:text-base [&_.text-xs]:text-sm">
                          {prevues.map((c) => (
                            <CartePrevueContenu key={c.id} carte={c} />
                          ))}
                          {realisees.map((c) => (
                            <CarteRealiseeCalendrier key={c.id} carte={c} />
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
              {p.vue !== "jour" && (
                <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-3 [&_.text-xs]:text-sm">
                  <TotauxSemaineCalendrier totaux={totauxDe(lundi)} compact afficherTaux={p.afficherTaux} />
                  <BoutonsCopie lundi={lundi} copiee={copiee} onCopier={() => copier(lundi)} onColler={() => coller(lundi)} occupe={occupe} />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
