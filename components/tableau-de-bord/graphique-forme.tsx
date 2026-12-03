"use client";

import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PointGraphique } from "@/lib/tableau-de-bord/forme";

interface Course {
  nom: string;
  date: string;
  priorite: "A" | "B" | "C";
}

const SERIES = [
  { cle: "ctl", nom: "Forme (CTL)" },
  { cle: "atl", nom: "Fatigue (ATL)" },
  { cle: "tsb", nom: "Fraîcheur (TSB)" },
] as const;

const nf1 = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 1 });
const signe = (v: number) => (v < 0 ? `−${nf1.format(-v)}` : nf1.format(v));

/** Jour AAAA-MM-JJ → nombre (axe continu, pour placer une course même sans point ce jour-là). */
const versT = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const versDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * CTL, ATL et TSB sur 90 jours (trait plein) et projection sur 14 jours
 * (pointillé, même couleur). Courses en repères verticaux. Un seul axe : les
 * trois mesures sont dans la même unité (charge par jour).
 */
export function GraphiqueForme({ points, courses }: { points: PointGraphique[]; courses: Course[] }) {
  const donnees = points.map((p) => ({ ...p, t: versT(p.date) }));
  const premier = donnees[0]?.t ?? 0;
  const dernier = donnees[donnees.length - 1]?.t ?? 0;
  return (
    <div className="h-72 w-full sm:h-80" role="img" aria-label="Forme, fatigue et fraîcheur sur 90 jours, avec projection sur 14 jours">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={donnees} margin={{ top: 20, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[premier, dernier]}
            tickFormatter={(t: number) => versDate(t).slice(5)}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickFormatter={(v: number) => signe(v)}
            tickLine={false}
            axisLine={false}
            width={48}
            allowDecimals={false}
          />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
          {courses.map((c) => (
            <ReferenceLine
              key={`${c.nom}-${c.date}`}
              x={versT(c.date)}
              stroke="var(--foreground)"
              strokeOpacity={0.6}
              label={{
                value: `★ ${c.nom} (${c.priorite})`,
                // Étiquette du côté où il y a de la place (à gauche du trait dans la seconde moitié).
                position: versT(c.date) > (premier + dernier) / 2 ? "insideTopRight" : "insideTopLeft",
                fill: "var(--foreground)",
                fontSize: 11,
              }}
            />
          ))}
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--popover-foreground)",
              fontSize: 13,
            }}
            itemStyle={{ color: "var(--popover-foreground)", padding: 0 }}
            labelFormatter={(t) => versDate(Number(t))}
            formatter={(v, nom) => [signe(Number(v)), String(nom)]}
          />
          <Legend
            itemSorter={null}
            iconType="plainline"
            wrapperStyle={{ fontSize: 12 }}
            formatter={(v: string) => <span style={{ color: "var(--foreground)" }}>{v}</span>}
          />
          {SERIES.map((s) => (
            <Line
              key={s.cle}
              dataKey={s.cle}
              name={s.nom}
              stroke={`var(--serie-${s.cle})`}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
          {SERIES.map((s) => (
            <Line
              key={`${s.cle}P`}
              dataKey={`${s.cle}P`}
              name={`${s.nom}, projetée`}
              stroke={`var(--serie-${s.cle})`}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              legendType="none"
              isAnimationActive={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
