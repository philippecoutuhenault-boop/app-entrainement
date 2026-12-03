"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { dupliquerModele, supprimerModele } from "@/lib/seances/actions";

/** Boutons d'une séance type : Modifier, Dupliquer, Supprimer. */
export function ActionsModele({ id, nom }: { id: string; nom: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const executer = (action: () => Promise<{ ok: boolean; message?: string }>) =>
    demarrer(async () => {
      const r = await action();
      if (!r.ok && r.message) window.alert(r.message);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap gap-1">
      <Link href={`/seances-types/${id}`} className={buttonVariants({ variant: "outline", size: "lg", className: "min-h-11" })}>
        Modifier
      </Link>
      <Button type="button" variant="outline" size="lg" className="min-h-11" disabled={enCours} onClick={() => executer(() => dupliquerModele(id))}>
        Dupliquer
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="lg"
        className="min-h-11"
        disabled={enCours}
        onClick={() => {
          if (window.confirm(`Supprimer la séance type « ${nom} » ? Les séances déjà prévues restent.`)) executer(() => supprimerModele(id));
        }}
      >
        Supprimer
      </Button>
    </div>
  );
}
