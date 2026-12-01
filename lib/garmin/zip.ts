/**
 * Fichier d'origine d'une activité Garmin : le download-service renvoie un zip
 * qui contient le .FIT (ex. « 25239421358_ACTIVITY.fit »). Pur, sans réseau.
 */
import { unzipSync } from "fflate";

/** Le fichier n'est ni un zip qui contient un .FIT, ni un .FIT. */
export class ErreurZip extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurZip";
  }
}

/** En-tête d'un .FIT : la signature « .FIT » aux octets 8 à 11. */
export function estFit(octets: Uint8Array): boolean {
  return (
    octets.length >= 12 &&
    octets[8] === 0x2e &&
    octets[9] === 0x46 &&
    octets[10] === 0x49 &&
    octets[11] === 0x54
  );
}

/** Signature d'un zip : « PK\x03\x04 ». */
function estZip(octets: Uint8Array): boolean {
  return octets.length >= 4 && octets[0] === 0x50 && octets[1] === 0x4b && octets[2] === 0x03 && octets[3] === 0x04;
}

/** Octets du .FIT : le premier .fit du zip, ou le fichier lui-même s'il est déjà un .FIT. */
export function extraireFit(octets: Uint8Array): Uint8Array {
  if (estFit(octets)) return octets;
  if (!estZip(octets)) throw new ErreurZip("Le fichier reçu de Garmin n'est ni un zip ni un .FIT.");

  let fichiers: Record<string, Uint8Array>;
  try {
    fichiers = unzipSync(octets, { filter: (f) => /\.fit$/i.test(f.name) });
  } catch {
    throw new ErreurZip("Le zip reçu de Garmin est illisible.");
  }
  const nom = Object.keys(fichiers).sort()[0];
  const fit = nom ? fichiers[nom] : undefined;
  if (!fit) throw new ErreurZip("Le zip reçu de Garmin ne contient pas de fichier .FIT.");
  return fit;
}
