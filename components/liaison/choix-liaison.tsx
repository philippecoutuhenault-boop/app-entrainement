"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SELECT } from "@/components/seances/editeur-etapes";
import { Button, buttonVariants } from "@/components/ui/button";
import { lierManuellement } from "@/lib/liaison/actions";
import { texteLiaison, type EtatLiaison } from "@/lib/liaison/options";

/**
 * Liaison manuelle depuis le détail d'une activité (mode « activite » : on
 * choisit une séance) ou d'une séance prévue (mode « seance » : on choisit une
 * activité). Relier, changer ou délier. Texte neutre, sans couleur de conformité.
 */
export function ChoixLiaison({ mode, id, etat }: { mode: "activite" | "seance"; id: string; etat: EtatLiaison }) {
  const router = useRouter();
  const [choix, setChoix] = useState("");
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [enCours, demarrer] = useTransition();

  const executer = (activiteId: string, seanceId: string | null, reussite: string) =>
    demarrer(async () => {
      const r = await lierManuellement(activiteId, seanceId);
      setMessage(r.ok ? { texte: reussite, erreur: false } : { texte: r.message, erreur: true });
      if (r.ok) {
        setChoix("");
        router.refresh();
      }
    });

  const relier = () => {
    if (!choix) return;
    if (mode === "activite") executer(id, choix, "Activité reliée.");
    else executer(choix, id, "Activité reliée.");
  };
  const delier = () => {
    if (!etat.liee) return;
    if (mode === "activite") executer(id, null, "Activité déliée.");
    else executer(etat.liee.id, null, "Activité déliée.");
  };

  const quoi = mode === "activite" ? "séance prévue" : "activité";
  const idChoix = `choix-liaison-${mode}`;
  return (
    <div className="flex flex-col gap-3">
      {etat.liee ? (
        <p className="text-sm">
          <Link href={etat.liee.lien} className="font-medium underline-offset-4 hover:underline">
            {etat.liee.libelle}
          </Link>
          <span className="text-muted-foreground"> · {texteLiaison(etat.liaison)}</span>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Aucune {quoi} liée.</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {etat.comparaison && (
          <Link href={etat.comparaison} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
            Prévu et réalisé
          </Link>
        )}
        {etat.liee && (
          <Button type="button" variant="outline" className="min-h-11" onClick={delier} disabled={enCours}>
            Délier
          </Button>
        )}
      </div>
      {etat.options.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={idChoix} className="text-sm font-medium">
            {etat.liee ? "Changer pour" : "Relier à"}
          </label>
          <select
            id={idChoix}
            className={`${SELECT} max-w-full`}
            value={choix}
            disabled={enCours}
            onChange={(e) => setChoix(e.currentTarget.value)}
          >
            <option value="">Choisir…</option>
            {etat.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.libelle}
                {o.note ? ` — ${o.note}` : ""}
              </option>
            ))}
          </select>
          <Button type="button" className="min-h-11" onClick={relier} disabled={enCours || !choix}>
            {etat.liee ? "Changer" : "Relier"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Aucune autre {quoi} dans les 3 jours avant ou après.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Un lien fait ou défait à la main n&apos;est jamais modifié par la liaison automatique.
      </p>
      <p aria-live="polite" className="min-h-5 text-sm">
        {enCours ? (
          <span className="text-muted-foreground">Enregistrement…</span>
        ) : (
          message && <span className={message.erreur ? "text-destructive" : undefined}>{message.texte}</span>
        )}
      </p>
    </div>
  );
}
