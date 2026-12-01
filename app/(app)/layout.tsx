import { Suspense, type ReactNode } from "react";
import { BoutonDeconnexion } from "@/components/auth/bouton-deconnexion";
import { LiensNavigation, Navigation } from "@/components/navigation";
import { exigerUtilisateur } from "@/lib/auth/session";

/** Toutes les pages de ce groupe exigent d'être connecté avec le courriel autorisé. */
export default function LayoutConnecte({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-2">
        <span className="hidden text-sm font-semibold sm:inline">App d&apos;entraînement</span>
        <Suspense fallback={<LiensNavigation chemin={null} />}>
          <Navigation />
        </Suspense>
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
