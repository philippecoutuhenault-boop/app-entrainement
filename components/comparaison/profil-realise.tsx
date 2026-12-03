"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formaterAllureDepuisKmh } from "@/lib/metrics/allure";
import type { PointProfil } from "@/lib/metrics/comparaison";
import type { TypeZone } from "@/lib/metrics/zones";

/** Largeur de l'axe vertical : le graphique prévu en barres est décalé d'autant pour partager l'axe du temps. */
export const LARGEUR_AXE_Y = 48;
export const MARGE_DROITE = 8;

const UNITES: Record<TypeZone, string> = { fc: "bpm", allure: "min/km", puissance: "W" };
export const TITRES_MESURE: Record<TypeZone, string> = { fc: "FC", allure: "allure", puissance: "puissance" };

const valeur = (mesure: TypeZone, v: number) =>
  mesure === "allure" ? (v > 0 ? formaterAllureDepuisKmh(v) : "—") : String(Math.round(v));

const minutes = (s: number) => {
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};

/**
 * Profil réalisé (moyenne mobile 30 s) sur le temps en mouvement, même axe que
 * le profil prévu en barres affiché au-dessus. Trait neutre (couleur du texte) :
 * aucune couleur ne dépend du respect du plan. L'allure est tracée en vitesse
 * (plus haut = plus rapide, comme les barres) et écrite en min/km.
 */
export function ProfilRealise({ points, mesure, axeS }: { points: PointProfil[]; mesure: TypeZone; axeS: number }) {
  const pasTick = axeS > 2 * 3600 ? 1800 : axeS > 3600 ? 900 : 600;
  const ticks = Array.from({ length: Math.floor(axeS / pasTick) + 1 }, (_, i) => i * pasTick);
  return (
    <div className="h-48 w-full" role="img" aria-label={`Profil réalisé : ${TITRES_MESURE[mesure]} (${UNITES[mesure]}), moyenne sur 30 s`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: MARGE_DROITE, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, axeS]}
            ticks={ticks}
            tickFormatter={minutes}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            width={LARGEUR_AXE_Y}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => valeur(mesure, v)}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--popover-foreground)",
              fontSize: 13,
            }}
            itemStyle={{ color: "var(--popover-foreground)", padding: 0 }}
            labelFormatter={(t) => `Temps ${minutes(Number(t))}`}
            formatter={(v) => [`${valeur(mesure, Number(v))} ${UNITES[mesure]}`, TITRES_MESURE[mesure]]}
          />
          <Line type="monotone" dataKey="v" stroke="var(--foreground)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
