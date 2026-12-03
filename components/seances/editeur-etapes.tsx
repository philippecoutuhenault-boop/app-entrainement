"use client";

import { ArrowDown, ArrowUp, Copy, Repeat, Trash2 } from "lucide-react";
import { ChampValeur } from "@/components/seances/champ-valeur";
import { Button } from "@/components/ui/button";
import { libelleEntier, libelleMinKm } from "@/lib/metrics/libelles-zones";
import { NUMEROS_ZONE, type NumeroZone, type TypeZone } from "@/lib/metrics/zones";
import {
  formaterAllureSaisie,
  formaterDistanceSaisie,
  formaterDureeSaisie,
  lireAllureKmh,
  lireDistance,
  lireDuree,
  lireEntier,
} from "@/lib/seances/saisie";
import {
  GENRES_ETAPE,
  LIBELLES_GENRE,
  LIMITES,
  estBloc,
  type Bloc,
  type Cible,
  type Element,
  type Etape,
  type GenreEtape,
  type Mesure,
} from "@/lib/seances/structure";
import type { ZonesParType } from "@/lib/seuils/types";

export const SELECT =
  "h-10 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const TYPES_CIBLE: Record<TypeZone, string> = { fc: "FC", allure: "Allure", puissance: "Puissance" };

export const nouvelleEtape = (genre: GenreEtape, secondes = 600, cible: Cible | null = null): Etape => ({
  genre,
  mesure: { type: "duree", secondes },
  cible,
});

/** Libellé d'une zone dans la liste de choix, ex. « Z4 · 175–182 bpm ». */
export function libelleZoneChoix(type: TypeZone, n: NumeroZone, zones: ZonesParType | null): string {
  const z = zones?.[type].find((x) => x.numero === n);
  if (!z) return `Z${n}`;
  if (type === "fc") return `Z${n} · ${libelleEntier(z)} bpm`;
  if (type === "puissance") return `Z${n} · ${libelleEntier(z)} W`;
  return `Z${n} · ${libelleMinKm(z)}/km`;
}

/* ---------- Cible ---------- */

export function EditeurCible({
  cible,
  onChange,
  zones,
  prefixe,
}: {
  cible: Cible | null;
  onChange: (c: Cible | null) => void;
  zones: ZonesParType | null;
  prefixe: string;
}) {
  const changerType = (t: string) => {
    if (!t) return onChange(null);
    onChange({ type: t as TypeZone, mode: "zone", zone: cible?.mode === "zone" ? cible.zone : 2 });
  };
  const plageParDefaut = (type: TypeZone): Cible => {
    const z = zones?.[type].find((x) => x.numero === 2);
    if (type === "allure") return { type, mode: "plage", min: z?.min ?? 12.5, max: z?.max ?? 14 };
    return { type, mode: "plage", min: z?.min ?? 140, max: z?.max ?? 160 };
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={`${prefixe} : type de cible`}
        className={SELECT}
        value={cible?.type ?? ""}
        onChange={(e) => changerType(e.currentTarget.value)}
      >
        <option value="">Sans cible</option>
        {(Object.keys(TYPES_CIBLE) as TypeZone[]).map((t) => (
          <option key={t} value={t}>
            {TYPES_CIBLE[t]}
          </option>
        ))}
      </select>
      {cible && (
        <select
          aria-label={`${prefixe} : zone ou plage`}
          className={SELECT}
          value={cible.mode === "zone" ? `z${cible.zone}` : "plage"}
          onChange={(e) => {
            const v = e.currentTarget.value;
            if (v === "plage") onChange(plageParDefaut(cible.type));
            else onChange({ type: cible.type, mode: "zone", zone: Number(v.slice(1)) as NumeroZone });
          }}
        >
          {NUMEROS_ZONE.map((n) => (
            <option key={n} value={`z${n}`}>
              {libelleZoneChoix(cible.type, n, zones)}
            </option>
          ))}
          <option value="plage">Plage précise…</option>
        </select>
      )}
      {cible?.mode === "plage" && <EditeurPlage cible={cible} onChange={onChange} prefixe={prefixe} />}
    </div>
  );
}

function EditeurPlage({
  cible,
  onChange,
  prefixe,
}: {
  cible: Extract<Cible, { mode: "plage" }>;
  onChange: (c: Cible) => void;
  prefixe: string;
}) {
  const ordonner = (a: number, b: number): Cible => ({ ...cible, min: Math.min(a, b), max: Math.max(a, b) });
  if (cible.type === "allure") {
    // En min/km : de l'allure la plus lente (min en km/h) à la plus rapide (max).
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <ChampValeur
          aria-label={`${prefixe} : allure la plus lente (min/km)`}
          valeur={cible.min}
          lire={lireAllureKmh}
          formater={formaterAllureSaisie}
          onChange={(v) => v !== null && onChange(ordonner(v, cible.max))}
          className="w-20"
          placeholder="4:00"
        />
        à
        <ChampValeur
          aria-label={`${prefixe} : allure la plus rapide (min/km)`}
          valeur={cible.max}
          lire={lireAllureKmh}
          formater={formaterAllureSaisie}
          onChange={(v) => v !== null && onChange(ordonner(cible.min, v))}
          className="w-20"
          placeholder="3:50"
        />
        /km
      </span>
    );
  }
  const unite = cible.type === "fc" ? "bpm" : "W";
  const positif = (t: string) => {
    const n = lireEntier(t);
    return n !== null && n > 0 ? n : null;
  };
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <ChampValeur
        aria-label={`${prefixe} : minimum (${unite})`}
        valeur={cible.min}
        lire={positif}
        formater={String}
        onChange={(v) => v !== null && onChange(ordonner(v, cible.max))}
        className="w-20"
        inputMode="numeric"
      />
      à
      <ChampValeur
        aria-label={`${prefixe} : maximum (${unite})`}
        valeur={cible.max}
        lire={positif}
        formater={String}
        onChange={(v) => v !== null && onChange(ordonner(cible.min, v))}
        className="w-20"
        inputMode="numeric"
      />
      {unite}
    </span>
  );
}

/* ---------- Mesure ---------- */

export function EditeurMesure({ mesure, onChange, prefixe }: { mesure: Mesure; onChange: (m: Mesure) => void; prefixe: string }) {
  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={`${prefixe} : durée ou distance`}
        className={SELECT}
        value={mesure.type}
        onChange={(e) =>
          onChange(e.currentTarget.value === "duree" ? { type: "duree", secondes: 600 } : { type: "distance", metres: 1000 })
        }
      >
        <option value="duree">Durée</option>
        <option value="distance">Distance</option>
      </select>
      {mesure.type === "duree" ? (
        <ChampValeur
          aria-label={`${prefixe} : durée (ex. 4:30, 10, 1 h)`}
          valeur={mesure.secondes}
          lire={lireDuree}
          formater={formaterDureeSaisie}
          onChange={(v) => v !== null && onChange({ type: "duree", secondes: v })}
          className="w-24"
          placeholder="4:30"
        />
      ) : (
        <span className="inline-flex items-center gap-1 text-sm">
          <ChampValeur
            aria-label={`${prefixe} : distance (km, ou « 400 m »)`}
            valeur={mesure.metres}
            lire={lireDistance}
            formater={formaterDistanceSaisie}
            onChange={(v) => v !== null && onChange({ type: "distance", metres: v })}
            className="w-24"
            inputMode="decimal"
          />
          {mesure.metres >= 1000 ? "km" : ""}
        </span>
      )}
    </div>
  );
}

/* ---------- Étape et bloc ---------- */

function Actions({
  prefixe,
  onMonter,
  onDescendre,
  onDupliquer,
  onSupprimer,
}: {
  prefixe: string;
  onMonter?: () => void;
  onDescendre?: () => void;
  onDupliquer?: () => void;
  onSupprimer: () => void;
}) {
  return (
    <div className="flex items-center gap-0.5">
      <Button type="button" variant="ghost" size="icon-lg" aria-label={`${prefixe} : monter`} disabled={!onMonter} onClick={onMonter}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon-lg" aria-label={`${prefixe} : descendre`} disabled={!onDescendre} onClick={onDescendre}>
        <ArrowDown />
      </Button>
      {onDupliquer && (
        <Button type="button" variant="ghost" size="icon-lg" aria-label={`${prefixe} : dupliquer`} onClick={onDupliquer}>
          <Copy />
        </Button>
      )}
      <Button type="button" variant="ghost" size="icon-lg" aria-label={`${prefixe} : supprimer`} onClick={onSupprimer}>
        <Trash2 />
      </Button>
    </div>
  );
}

function EditeurEtape({
  etape,
  onChange,
  zones,
  prefixe,
  actions,
}: {
  etape: Etape;
  onChange: (e: Etape) => void;
  zones: ZonesParType | null;
  prefixe: string;
  actions: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label={`${prefixe} : genre`}
          className={`${SELECT} font-medium`}
          value={etape.genre}
          onChange={(e) => onChange({ ...etape, genre: e.currentTarget.value as GenreEtape })}
        >
          {GENRES_ETAPE.map((g) => (
            <option key={g} value={g}>
              {LIBELLES_GENRE[g]}
            </option>
          ))}
        </select>
        {actions}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <EditeurMesure mesure={etape.mesure} onChange={(mesure) => onChange({ ...etape, mesure })} prefixe={prefixe} />
        <EditeurCible cible={etape.cible} onChange={(cible) => onChange({ ...etape, cible })} zones={zones} prefixe={prefixe} />
      </div>
    </div>
  );
}

function deplacer<T>(liste: readonly T[], i: number, sens: -1 | 1): T[] {
  const copie = [...liste];
  const [x] = copie.splice(i, 1);
  copie.splice(i + sens, 0, x!);
  return copie;
}

function EditeurBloc({
  bloc,
  onChange,
  zones,
  prefixe,
  actions,
}: {
  bloc: Bloc;
  onChange: (b: Bloc) => void;
  zones: ZonesParType | null;
  prefixe: string;
  actions: React.ReactNode;
}) {
  const changer = (etapes: Etape[]) => onChange({ ...bloc, etapes });
  return (
    <div className="flex flex-col gap-2 rounded-lg border-2 border-dashed p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-medium">
          <Repeat className="size-4" aria-hidden />
          Répéter
          <ChampValeur
            aria-label={`${prefixe} : nombre de répétitions`}
            valeur={bloc.repetitions}
            lire={(t) => {
              const n = lireEntier(t);
              return n !== null && n >= 1 && n <= LIMITES.repetitions ? n : null;
            }}
            formater={String}
            onChange={(n) => n !== null && onChange({ ...bloc, repetitions: n })}
            className="w-16"
            inputMode="numeric"
          />
          fois
        </span>
        {actions}
      </div>
      <ol className="flex flex-col gap-2">
        {bloc.etapes.map((e, i) => {
          const p = `${prefixe}, étape ${i + 1}`;
          return (
            <li key={i}>
              <EditeurEtape
                etape={e}
                zones={zones}
                prefixe={p}
                onChange={(n) => changer(bloc.etapes.map((x, j) => (j === i ? n : x)))}
                actions={
                  <Actions
                    prefixe={p}
                    onMonter={i > 0 ? () => changer(deplacer(bloc.etapes, i, -1)) : undefined}
                    onDescendre={i < bloc.etapes.length - 1 ? () => changer(deplacer(bloc.etapes, i, 1)) : undefined}
                    onSupprimer={() => (bloc.etapes.length > 1 ? changer(bloc.etapes.filter((_, j) => j !== i)) : undefined)}
                  />
                }
              />
            </li>
          );
        })}
      </ol>
      {bloc.etapes.length < LIMITES.etapesParBloc && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="min-h-11 w-fit"
          onClick={() => changer([...bloc.etapes, nouvelleEtape("recuperation", 120, { type: "fc", mode: "zone", zone: 1 })])}
        >
          + Étape dans le bloc
        </Button>
      )}
    </div>
  );
}

/** Liste des éléments (étapes et blocs répétés) d'une séance structurée. */
export function EditeurElements({
  elements,
  onChange,
  zones,
}: {
  elements: Element[];
  onChange: (e: Element[]) => void;
  zones: ZonesParType | null;
}) {
  return (
    <ol className="flex flex-col gap-2">
      {elements.map((el, i) => {
        const prefixe = estBloc(el) ? `Bloc ${i + 1}` : `Étape ${i + 1}`;
        const actions = (
          <Actions
            prefixe={prefixe}
            onMonter={i > 0 ? () => onChange(deplacer(elements, i, -1)) : undefined}
            onDescendre={i < elements.length - 1 ? () => onChange(deplacer(elements, i, 1)) : undefined}
            onDupliquer={
              elements.length < LIMITES.elements
                ? () => onChange([...elements.slice(0, i + 1), structuredClone(el), ...elements.slice(i + 1)])
                : undefined
            }
            onSupprimer={() => onChange(elements.filter((_, j) => j !== i))}
          />
        );
        const remplacer = (n: Element) => onChange(elements.map((x, j) => (j === i ? n : x)));
        return (
          <li key={i}>
            {estBloc(el) ? (
              <EditeurBloc bloc={el} onChange={remplacer} zones={zones} prefixe={prefixe} actions={actions} />
            ) : (
              <EditeurEtape etape={el} onChange={remplacer} zones={zones} prefixe={prefixe} actions={actions} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
