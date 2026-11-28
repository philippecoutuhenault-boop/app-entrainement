"use client";

import { useActionState, useMemo, useState } from "react";
import { ApercuZones } from "@/components/parametres/apercu-zones";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formaterAllureDepuisKmh, formaterMinSec, lireMinSec } from "@/lib/metrics/allure";
import {
  ajusterBorne,
  calculerZones,
  fcVeloEstimee,
  TYPES_ZONE,
  validerZones,
  zonesDuType,
  type NumeroZone,
  type TypeZone,
  type ValeursSeuil,
  type Zone,
} from "@/lib/metrics/zones";
import { ajouterSeuil, type EtatAjoutSeuil } from "@/lib/seuils/actions";
import { NOMS_SPORT } from "@/lib/seuils/affichage";
import {
  SPORTS_PARAMETRES,
  type NouveauSeuil,
  type SportParametres,
} from "@/lib/seuils/validation";

type Champ = "fcMax" | "lt1Fc" | "lt2Fc" | "lt1Kmh" | "lt2Kmh" | "ftpW" | "css";
type Champs = Record<Champ, string>;

const ETAT_INITIAL: EtatAjoutSeuil = { statut: "initial" };

/** « 14,5 » ou « 14.5 » → 14.5; vide ou invalide → null. */
function lireNombre(texte: string): number | null {
  const t = texte.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const texte = (n: number | null) => (n === null ? "" : String(n));

function champsDepuis(v: ValeursSeuil | null): Champs {
  return {
    fcMax: texte(v?.fcMax ?? null),
    lt1Fc: texte(v?.lt1Fc ?? null),
    lt2Fc: texte(v?.lt2Fc ?? null),
    lt1Kmh: texte(v?.lt1Kmh ?? null),
    lt2Kmh: texte(v?.lt2Kmh ?? null),
    ftpW: texte(v?.ftpW ?? null),
    css: v?.cssS100m ? formaterMinSec(v.cssS100m) : "",
  };
}

function Champ({
  libelle,
  aide,
  ...props
}: { libelle: string; aide?: string } & React.ComponentProps<typeof Input>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {libelle}
      <Input {...props} />
      {aide && <span className="text-xs font-normal text-muted-foreground">{aide}</span>}
    </label>
  );
}

/**
 * Ajout d'un nouveau seuil daté. Les zones se recalculent à chaque saisie;
 * l'aperçu permet d'ajuster une borne avant d'enregistrer.
 */
export function FormulaireSeuil({
  aujourdhui,
  enVigueur,
  fcVeloEstimeeActuelle,
}: {
  aujourdhui: string;
  /** Seuils en vigueur aujourd'hui, pour préremplir le formulaire. */
  enVigueur: Record<SportParametres, ValeursSeuil | null>;
  fcVeloEstimeeActuelle: boolean;
}) {
  const [etat, action, enCours] = useActionState(ajouterSeuil, ETAT_INITIAL);
  const [sport, setSport] = useState<SportParametres>("course");
  const [dateEffet, setDateEffet] = useState(aujourdhui);
  const [champs, setChamps] = useState<Champs>(() => champsDepuis(enVigueur.course));
  const [fcEstimee, setFcEstimee] = useState(fcVeloEstimeeActuelle);
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");
  /** Zones ajustées à la main; null = zones calculées depuis les seuils. */
  const [zonesManuelles, setZonesManuelles] = useState<Zone[] | null>(null);

  const course = enVigueur.course;
  const fcEstimeePossible = sport === "velo" && course?.lt1Fc != null && course.lt2Fc != null;
  const fcDeduite = sport === "velo" && fcEstimee && fcEstimeePossible;

  const valeurs: ValeursSeuil = useMemo(() => {
    const v: ValeursSeuil = {
      fcMax: lireNombre(champs.fcMax),
      lt1Fc: lireNombre(champs.lt1Fc),
      lt2Fc: lireNombre(champs.lt2Fc),
      lt1Kmh: lireNombre(champs.lt1Kmh),
      lt2Kmh: lireNombre(champs.lt2Kmh),
      ftpW: lireNombre(champs.ftpW),
      cssS100m: lireMinSec(champs.css),
    };
    if (sport !== "course") Object.assign(v, { lt1Kmh: null, lt2Kmh: null });
    if (sport !== "velo") v.ftpW = null;
    if (sport === "natation") Object.assign(v, { fcMax: null, lt1Fc: null, lt2Fc: null });
    else v.cssS100m = null;
    if (fcDeduite && course) Object.assign(v, fcVeloEstimee(course));
    return v;
  }, [champs, sport, fcDeduite, course]);

  const zonesCalculees = useMemo(
    () => calculerZones(sport, valeurs, { fcEstimee: fcDeduite }),
    [sport, valeurs, fcDeduite],
  );
  const zones = zonesManuelles ?? zonesCalculees;
  const erreursZones = validerZones(zones);

  const changerChamp = (c: Champ, v: string) => {
    setChamps((avant) => ({ ...avant, [c]: v }));
    setZonesManuelles(null); // un seuil change : les zones se recalculent
  };

  const changerSport = (s: SportParametres) => {
    setSport(s);
    setChamps(champsDepuis(enVigueur[s]));
    setZonesManuelles(null);
  };

  const ajuster = (type: TypeZone, numero: NumeroZone, borne: "min" | "max", v: number) => {
    setZonesManuelles(ajusterBorne(zones, type, numero, borne, v));
  };

  const donnees: NouveauSeuil = { sport, dateEffet, valeurs, zones, source, notes };
  const vitesse = (c: "lt1Kmh" | "lt2Kmh") => {
    const n = lireNombre(champs[c]);
    return n && n > 0 ? `${formaterAllureDepuisKmh(n)} /km` : "km/h";
  };

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="donnees" value={JSON.stringify(donnees)} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Sport</legend>
        <div className="grid grid-cols-3 gap-2">
          {SPORTS_PARAMETRES.map((s) => (
            <label
              key={s}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground"
            >
              <input
                type="radio"
                name="sport"
                value={s}
                checked={sport === s}
                onChange={() => changerSport(s)}
                className="sr-only"
              />
              {NOMS_SPORT[s]}
            </label>
          ))}
        </div>
        {sport === "course" && (
          <p className="text-xs text-muted-foreground">
            S&apos;applique aussi au trail et à la randonnée (zones FC).
          </p>
        )}
      </fieldset>

      <Champ
        libelle="Date d'effet"
        type="date"
        required
        value={dateEffet}
        onChange={(e) => setDateEffet(e.currentTarget.value)}
        aide="Le seuil s'applique à partir de cette date. Les anciens seuils restent inchangés."
      />

      <div className="grid grid-cols-2 gap-3">
        {sport === "velo" && (
          <Champ
            libelle="FTP (W)"
            inputMode="numeric"
            value={champs.ftpW}
            onChange={(e) => changerChamp("ftpW", e.currentTarget.value)}
          />
        )}
        {sport !== "natation" && (
          <>
            <Champ
              libelle="FC max (bpm)"
              inputMode="numeric"
              value={fcDeduite ? texte(valeurs.fcMax) : champs.fcMax}
              disabled={fcDeduite}
              onChange={(e) => changerChamp("fcMax", e.currentTarget.value)}
            />
            <Champ
              libelle="LT1 (bpm)"
              inputMode="numeric"
              value={fcDeduite ? texte(valeurs.lt1Fc) : champs.lt1Fc}
              disabled={fcDeduite}
              onChange={(e) => changerChamp("lt1Fc", e.currentTarget.value)}
            />
            <Champ
              libelle="LT2 (bpm)"
              inputMode="numeric"
              value={fcDeduite ? texte(valeurs.lt2Fc) : champs.lt2Fc}
              disabled={fcDeduite}
              onChange={(e) => changerChamp("lt2Fc", e.currentTarget.value)}
            />
          </>
        )}
        {sport === "course" && (
          <>
            <Champ
              libelle="LT1 (km/h)"
              inputMode="decimal"
              value={champs.lt1Kmh}
              aide={vitesse("lt1Kmh")}
              onChange={(e) => changerChamp("lt1Kmh", e.currentTarget.value)}
            />
            <Champ
              libelle="LT2 (km/h)"
              inputMode="decimal"
              value={champs.lt2Kmh}
              aide={vitesse("lt2Kmh")}
              onChange={(e) => changerChamp("lt2Kmh", e.currentTarget.value)}
            />
          </>
        )}
        {sport === "natation" && (
          <Champ
            libelle="CSS (min:s /100 m)"
            placeholder="1:35"
            value={champs.css}
            onChange={(e) => changerChamp("css", e.currentTarget.value)}
          />
        )}
      </div>

      {sport === "velo" && (
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={fcDeduite}
            disabled={!fcEstimeePossible}
            onChange={(e) => {
              setFcEstimee(e.currentTarget.checked);
              setZonesManuelles(null);
            }}
            className="mt-0.5 size-5"
          />
          <span>
            Zones FC estimées depuis la course (moins 8 bpm, FC max inchangée), en attendant un
            test vélo.
          </span>
        </label>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ
          libelle="Source"
          placeholder="Ex. test lactate, janvier 2027"
          value={source}
          onChange={(e) => setSource(e.currentTarget.value)}
        />
        <Champ libelle="Notes" value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
      </div>

      <div className="flex flex-col gap-4 rounded-lg border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Aperçu des nouvelles zones</h3>
          {zonesManuelles && (
            <Button type="button" variant="outline" size="lg" onClick={() => setZonesManuelles(null)}>
              Recalculer depuis les seuils
            </Button>
          )}
        </div>
        {zones.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {sport === "natation"
              ? "Pas de zones en natation : seule la CSS est enregistrée."
              : "Entre les seuils pour voir les zones."}
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Calculées avec les règles de la spécification. Tu peux ajuster une borne : la zone
              voisine suit.
            </p>
            {TYPES_ZONE.map((t) => (
              <ApercuZones
                key={t}
                type={t}
                zones={zonesDuType(zones, t)}
                ftpW={valeurs.ftpW}
                onAjuster={ajuster}
              />
            ))}
          </>
        )}
        {erreursZones.length > 0 && (
          <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
            {erreursZones.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>

      {etat.statut === "erreur" && (
        <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
          {etat.erreurs.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {etat.statut === "enregistre" && (
        <p role="status" className="text-sm">
          Seuil enregistré : il s&apos;applique à partir du {etat.dateEffet}.
        </p>
      )}

      <Button type="submit" size="lg" className="h-11" disabled={enCours || erreursZones.length > 0}>
        {enCours ? "Enregistrement…" : "Enregistrer le nouveau seuil"}
      </Button>
    </form>
  );
}
