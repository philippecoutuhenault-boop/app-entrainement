"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { NUMEROS_ZONE } from "@/lib/metrics/zones";

export interface PointZones {
  /** Lundi de la semaine (AAAA-MM-JJ). */
  semaine: string;
  /** Heures par zone. */
  z1: number;
  z2: number;
  z3: number;
  z4: number;
  z5: number;
}

const heuresMinutes = (h: number) => {
  const min = Math.round(h * 60);
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
};

/**
 * Temps par zone FC, par semaine, en barres empilées (Z1 en bas). Couleurs des
 * zones du thème partagé (--zone-1 à --zone-5, app/globals.css), 2 px de surface
 * entre les segments. Les valeurs exactes sont dans le tableau de la page.
 */
export function HistogrammeZones({ donnees }: { donnees: PointZones[] }) {
  return (
    <div className="h-72 w-full" role="img" aria-label="Temps par zone FC, par semaine (heures)">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={donnees} margin={{ top: 8, right: 4, bottom: 0, left: -16 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="semaine"
            tickFormatter={(s: string) => s.slice(5)}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={8}
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            width={44}
            unit=" h"
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--popover-foreground)",
              fontSize: 13,
            }}
            itemStyle={{ color: "var(--popover-foreground)", padding: 0 }}
            labelFormatter={(s) => `Semaine du ${String(s)}`}
            formatter={(v, nom) => [heuresMinutes(Number(v)), String(nom)]}
            itemSorter={(item) => -Number(String(item.dataKey).slice(1))}
          />
          <Legend
            iconType="square"
            iconSize={10}
            wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }}
            formatter={(v: string) => <span style={{ color: "var(--foreground)" }}>{v}</span>}
          />
          {NUMEROS_ZONE.map((n) => (
            <Bar
              key={n}
              dataKey={`z${n}`}
              name={`Z${n}`}
              stackId="zones"
              fill={`var(--zone-${n})`}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
