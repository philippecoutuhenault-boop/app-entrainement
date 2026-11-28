import { Suspense, type ReactNode } from "react";
import { BoutonDeconnexion } from "@/components/auth/bouton-deconnexion";
import { exigerUtilisateur } from "@/lib/auth/session";

/** Toutes les pages de ce groupe exigent d'être connecté avec le courriel autorisé. */
export default function LayoutConnecte({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm font-semibold">App d&apos;entraînement</span>
        <BoutonDeconnexion />
      </header>
      <Suspense fallback={<p className="px-4 py-8 text-muted-foreground">Chargement…</p>}>
        <Garde>{children}</Garde>
      </Suspense>
    </>
  );
}

async function Garde({ children }: { children: ReactNode }) {
  await exigerUtilisateur();
  return children;
}
