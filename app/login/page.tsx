import type { Metadata } from "next";
import { Suspense } from "react";
import { FormulaireConnexion } from "@/components/auth/formulaire-connexion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Connexion · App d'entraînement" };

export default function PageConnexion() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Connexion</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={null}>
            <FormulaireConnexion />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
