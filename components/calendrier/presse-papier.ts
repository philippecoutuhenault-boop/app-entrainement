"use client";

import { useSyncExternalStore } from "react";

/** Semaine copiée (lundi), gardée le temps de la session du navigateur. */
const CLE = "calendrier:semaine-copiee";
const EVENEMENT = "calendrier:presse-papier";

function abonner(rappel: () => void) {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", rappel);
  };
}

const lire = () => {
  try {
    return window.sessionStorage.getItem(CLE);
  } catch {
    return null;
  }
};

export function useSemaineCopiee(): [string | null, (lundi: string | null) => void] {
  const valeur = useSyncExternalStore(abonner, lire, () => null);
  const ecrire = (lundi: string | null) => {
    try {
      if (lundi) window.sessionStorage.setItem(CLE, lundi);
      else window.sessionStorage.removeItem(CLE);
    } catch {
      // Stockage indisponible (navigation privée stricte) : on ignore.
    }
    window.dispatchEvent(new Event(EVENEMENT));
  };
  return [valeur, ecrire];
}
