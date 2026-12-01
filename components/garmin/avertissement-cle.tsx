import { TriangleAlert } from "lucide-react";
import { messageExpiration, type EtatExpiration } from "@/lib/garmin/expiration";

/** Bandeau visible 7 jours avant l'expiration de la clé Garmin, et après. Rien sinon. */
export function AvertissementCle({ etat }: { etat: EtatExpiration }) {
  const message = messageExpiration(etat);
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>{message}</p>
    </div>
  );
}
