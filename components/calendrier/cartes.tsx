"use client";

import Link from "next/link";
import { useDraggable } from "@dnd-kit/core";
import { cn } from "cn";
import { PastilleType } from "@/components/theme/pastille-type";
import { texteChargePrevue, texteChargeRealisee } from "@/lib/charge/affichage";
import { libelleSport } from "@/lib/fit/sport";
import { dPlus, hm, kmCourt, textePrevu, type CartePrevue, type CarteRealisee } from "@/lib/calendrier/vue";
import { varSport } from "@/lib/theme/palette";

function Mesures({ dureeS, distanceM, deniveleM }: { dureeS: number | null; distanceM: number | null; deniveleM: number | null }) {
  const parties = [dureeS ? hm(dureeS) : null, distanceM ? kmCourt(distanceM) : null, dPlus(deniveleM) || null].filter(Boolean);
  if (parties.length === 0) return null;
  return <span className="block text-xs tabular-nums opacity-90">{parties.join(" · ")}</span>;
}

/** Charge de la carte (unité TSS); le texte « charge » est écrit, la couleur ne porte rien. */
function Charge({ texte, titre }: { texte: string; titre: string }) {
  return (
    <span className="block text-xs tabular-nums opacity-90" title={titre}>
      Charge {texte}
    </span>
  );
}

/** Contenu d'une séance prévue : carte claire avec contour à la couleur du sport. */
export function CartePrevueContenu({ carte, lien = true }: { carte: CartePrevue; lien?: boolean }) {
  const contenu = (
    <>
      <span className="sr-only">Prévu : </span>
      <span className="flex items-start gap-1">
        <span className="line-clamp-2 flex-1 text-sm leading-tight font-medium">{carte.titre}</span>
        <PastilleType type={carte.type} compact className="mt-0.5" />
      </span>
      <Mesures dureeS={carte.dureeS} distanceM={carte.distanceM} deniveleM={carte.deniveleM} />
      <Charge
        texte={texteChargePrevue({ charge: carte.charge, partielle: carte.chargePartielle })}
        titre={
          carte.charge === null
            ? "Charge prévue inconnue : aucune cible utilisable"
            : carte.chargePartielle
              ? "Charge prévue minimale : des étapes sans cible ne sont pas comptées"
              : "Charge prévue (estimée)"
        }
      />
    </>
  );
  const classes =
    "block rounded-md border-[1.5px] bg-card px-2 py-1.5 text-card-foreground hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";
  const style = { borderColor: varSport(carte.sport) };
  if (!lien) {
    return (
      <div className={cn(classes, "shadow-lg")} style={style}>
        {contenu}
      </div>
    );
  }
  return (
    <Link href={`/calendrier/seance/${carte.id}`} draggable={false} className={classes} style={style}>
      {contenu}
    </Link>
  );
}

/** Séance prévue glissable vers un autre jour (bureau); un clic ouvre l'éditeur. */
export function CartePrevueGlissable({ carte }: { carte: CartePrevue }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `seance:${carte.id}`,
    data: { genre: "seance", id: carte.id },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      aria-roledescription="séance prévue à glisser vers un autre jour"
      className={cn("touch-manipulation", isDragging && "opacity-40")}
    >
      <CartePrevueContenu carte={carte} />
    </div>
  );
}

/**
 * Activité réalisée : carte pleine (teinte du sport). Un clic ouvre son détail
 * (temps en zones), ou la comparaison prévu / réalisé si elle est liée à une
 * séance prévue : une seule carte, avec la mention neutre « prévu : … ».
 */
export function CarteRealiseeCalendrier({ carte }: { carte: CarteRealisee }) {
  return (
    <Link
      href={carte.prevu ? `/calendrier/comparaison/${carte.id}` : `/activites/${carte.id}`}
      className="block rounded-md border-[1.5px] px-2 py-1.5 text-foreground hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:hover:brightness-110"
      style={{
        borderColor: varSport(carte.sport),
        background: `color-mix(in oklch, ${varSport(carte.sport)} 30%, var(--card))`,
      }}
    >
      <span className="sr-only">Réalisé : </span>
      <span className="flex items-start gap-1">
        <span className="flex-1 text-sm leading-tight font-medium">{libelleSport(carte.sport, carte.sousSport)}</span>
        <PastilleType type={carte.type} compact className="mt-0.5" />
      </span>
      <span className="block text-xs opacity-80">{carte.heure}</span>
      <Mesures dureeS={carte.dureeS} distanceM={carte.distanceM} deniveleM={carte.deniveleM} />
      <Charge
        texte={texteChargeRealisee({ charge: carte.charge, methode: carte.methodeCharge })}
        titre={
          carte.methodeCharge === null
            ? "Charge pas encore calculée"
            : carte.methodeCharge === "inconnue"
              ? "Charge inconnue : ni FC ni RPE"
              : "Charge réalisée"
        }
      />
      {carte.prevu && (
        <span className="block text-xs tabular-nums opacity-80" title="Durée et charge de la séance prévue liée">
          {textePrevu(carte.prevu)}
        </span>
      )}
    </Link>
  );
}
