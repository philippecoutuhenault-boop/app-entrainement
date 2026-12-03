"use client";

import { RefreshCw } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { avancerRecalcul, lancerRecalculComplet, type ReponseRecalcul } from "@/lib/charge/actions";

const pluriel = (n: number, mot: string) => `${n} ${n > 1 ? `${mot}s` : mot}`;

/**
 * Recalcul complet de la charge (toutes les activités, puis daily_metrics).
 * Le serveur travaille au plus 40 s par appel; le composant le rappelle tant
 * qu'il reste des activités. La progression reste en base : si la page est
 * fermée, la prochaine synchro calcule les activités restantes.
 */
export function RecalculCharge({ enAttente }: { enAttente: number }) {
  const [message, setMessage] = useState<string | null>(
    enAttente > 0 ? `${pluriel(enAttente, "activité")} en attente de calcul.` : null,
  );
  const [enCours, demarrer] = useTransition();
  const actif = useRef(false);

  function lancer() {
    if (actif.current) return;
    actif.current = true;
    setMessage("Recalcul en cours…");
    demarrer(async () => {
      let total = 0;
      try {
        let r: ReponseRecalcul = await lancerRecalculComplet();
        for (;;) {
          if (!r.ok) {
            setMessage(r.message);
            return;
          }
          total += r.traitees;
          if (r.restantes === 0) {
            setMessage(`Charge recalculée : ${pluriel(total, "activité")}. Forme, fatigue et fraîcheur mises à jour.`);
            return;
          }
          if (r.traitees === 0) {
            setMessage(`${pluriel(r.restantes, "activité")} restent à calculer. Réessaie dans un moment.`);
            return;
          }
          setMessage(`Recalcul en cours… ${pluriel(total, "activité")} faites, ${r.restantes} à faire.`);
          r = await avancerRecalcul();
        }
      } catch {
        setMessage("Le serveur ne répond pas. Les activités restantes seront calculées à la prochaine synchro, ou relance le recalcul.");
      } finally {
        actif.current = false;
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="lg" className="w-fit" onClick={lancer} disabled={enCours}>
        <RefreshCw aria-hidden className={enCours ? "animate-spin" : undefined} />
        Recalculer toute la charge
      </Button>
      {message && (
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  );
}
