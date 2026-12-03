"use client";

import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GroupeCouleurSport } from "@/lib/theme/palette";

export interface PointSemaine {
  /** Lundi (AAAA-MM-JJ). */
  semaine: string;
  charge: number;
  /** Vraie s'il manque des charges : la charge est un minimum. */
  chargeMinimum: boolean;
  /** Heures par groupe de sport (clé = groupe). */
  [groupe: string]: number | string | boolean;
}

const MARGES = { top: 8, right: 8, bottom: 0, left: 0 };
const LARGEUR_AXE = 48;

const STYLE_INFOBULLE = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--popover-foreground)",
    fontSize: 13,
  },
  itemStyle: { color: "var(--popover-foreground)", padding: 0 },
} as const;

const axeX = {
  dataKey: "semaine",
  tickFormatter: (s: string) => s.slice(5),
  tick: { fill: "var(--muted-foreground)", fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: "var(--border)" },
} as const;

const axeY = { tick: { fill: "var(--muted-foreground)", fontSize: 12 }, tickLine: false, axisLine: false, width: LARGEUR_AXE } as const;

const heuresMinutes = (h: number) => {
  const min = Math.round(h * 60);
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
};

/**
 * Les 8 dernières semaines : heures par sport (barres empilées, couleurs des
 * sports) et, juste dessous (même échelle des semaines : les points sont au centre des barres) sur le même axe des semaines, la charge de chaque
 * semaine en ligne. Deux graphiques alignés plutôt qu'un double axe : les
 * heures et la charge n'ont pas la même unité.
 */
export function GraphiqueSemaines({
  donnees,
  groupes,
}: {
  donnees: PointSemaine[];
  groupes: { groupe: GroupeCouleurSport; libelle: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="h-56 w-full" role="img" aria-label="Volume des 8 dernières semaines, en heures, par sport">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={donnees} margin={MARGES} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis {...axeX} />
            <YAxis {...axeY} allowDecimals={false} unit=" h" />
            <Tooltip
              {...STYLE_INFOBULLE}
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              labelFormatter={(s) => `Semaine du ${String(s)}`}
              formatter={(v, nom) => [heuresMinutes(Number(v)), String(nom)]}
            />
            <Legend
              itemSorter={null}
              iconType="square"
              iconSize={10}
              wrapperStyle={{ fontSize: 12 }}
              formatter={(v: string) => <span style={{ color: "var(--foreground)" }}>{v}</span>}
            />
            {groupes.map(({ groupe, libelle }) => (
              <Bar
                key={groupe}
                dataKey={groupe}
                name={libelle}
                stackId="sports"
                fill={`var(--sport-${groupe})`}
                stroke="var(--card)"
                strokeWidth={2}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs font-medium">Charge de la semaine (TSS)</p>
      <div className="h-28 w-full" role="img" aria-label="Charge des 8 dernières semaines">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={donnees} margin={MARGES} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            {/* Échelle en bandes, comme l'histogramme : chaque point est au centre de sa barre. */}
            <XAxis {...axeX} scale="band" />
            <YAxis {...axeY} allowDecimals={false} />
            <Tooltip
              {...STYLE_INFOBULLE}
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              labelFormatter={(s) => `Semaine du ${String(s)}`}
              formatter={(v, _nom, item) => [
                `${(item.payload as PointSemaine).chargeMinimum ? "≥ " : ""}${Math.round(Number(v))}`,
                "Charge",
              ]}
            />
            <Line
              dataKey="charge"
              name="Charge"
              stroke="var(--foreground)"
              strokeWidth={2}
              dot={{ r: 4, fill: "var(--foreground)", stroke: "var(--card)", strokeWidth: 2 }}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
