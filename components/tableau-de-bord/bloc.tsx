import type { ReactNode } from "react";
import { cn } from "cn";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Carte d'un bloc du tableau de bord (titre, précision, contenu). */
export function Bloc({
  titre,
  description,
  className,
  children,
}: {
  titre: string;
  description?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle className="text-lg">
          <h2>{titre}</h2>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

/** Bloc en cours de chargement (même gabarit, sans saut de mise en page). */
export function BlocEnChargement({ titre, className, hauteur = "h-24" }: { titre: string; className?: string; hauteur?: string }) {
  return (
    <Bloc titre={titre} className={className}>
      <div aria-busy="true" aria-label={`${titre} : chargement`} className={cn("animate-pulse rounded-md bg-muted", hauteur)} />
    </Bloc>
  );
}
