/**
 * Forme, fatigue, fraîcheur (moyennes mobiles exponentielles). Pur, sans accès à la base.
 * CTL_t = CTL_(t−1) + (TSS_t − CTL_(t−1)) / 42
 * ATL_t = ATL_(t−1) + (TSS_t − ATL_(t−1)) / 7
 * TSB_t = CTL_(t−1) − ATL_(t−1)
 * Un jour sans séance compte une charge de 0.
 */

export const CONSTANTE_CTL = 42;
export const CONSTANTE_ATL = 7;

export interface Forme {
  ctl: number;
  atl: number;
  tsb: number;
}

export interface DepartForme {
  ctl: number;
  atl: number;
}

/** Un jour de plus à partir des valeurs de la veille. */
export function jourSuivant(veille: DepartForme, charge: number): Forme {
  return {
    ctl: veille.ctl + (charge - veille.ctl) / CONSTANTE_CTL,
    atl: veille.atl + (charge - veille.atl) / CONSTANTE_ATL,
    tsb: veille.ctl - veille.atl,
  };
}

/** Série jour par jour (une charge par jour, dans l'ordre), à partir de 0 par défaut. */
export function serieForme(charges: readonly number[], depart: DepartForme = { ctl: 0, atl: 0 }): Forme[] {
  const sortie: Forme[] = [];
  let veille = depart;
  for (const c of charges) {
    const f = jourSuivant(veille, c);
    sortie.push(f);
    veille = f;
  }
  return sortie;
}
