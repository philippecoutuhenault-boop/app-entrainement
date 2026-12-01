/**
 * Décodage d'un fichier .FIT avec le SDK officiel Garmin (@garmin/fitsdk).
 * Pur, sans accès à la base : octets en entrée, messages utiles en sortie.
 */
import { Decoder, Stream } from "@garmin/fitsdk";

/**
 * Champs lus dans le message « session ». Le SDK convertit les types en texte
 * (ex. sport « running ») et les dates en Date, même si ses types TypeScript
 * annoncent des nombres : on décrit ici ce qu'il renvoie vraiment.
 */
export interface SessionFit {
  startTime?: Date;
  sport?: string;
  subSport?: string;
  totalTimerTime?: number;
  totalElapsedTime?: number;
  totalDistance?: number;
  totalAscent?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgPower?: number;
  normalizedPower?: number;
}

/** Échantillon du flux (message « record »). */
export interface RecordFit {
  timestamp?: Date;
  heartRate?: number;
  speed?: number;
  enhancedSpeed?: number;
  power?: number;
  altitude?: number;
  enhancedAltitude?: number;
}

/** Événement (message « event »), dont ceux du chrono : timer start / stop. */
export interface EvenementFit {
  timestamp?: Date;
  event?: string;
  eventType?: string;
}

export interface MessagesFit {
  sessions: SessionFit[];
  records: RecordFit[];
  evenements: EvenementFit[];
}

/** Fichier illisible ou non pris en charge; le message s'affiche tel quel. */
export class ErreurFit extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurFit";
  }
}

/** Lit les messages d'un fichier .FIT. Lève ErreurFit si le fichier est invalide. */
export function decoderFit(octets: Uint8Array): MessagesFit {
  if (octets.byteLength === 0) {
    throw new ErreurFit("Fichier vide.");
  }
  const stream = Stream.fromByteArray(octets);
  if (!Decoder.isFIT(stream)) {
    throw new ErreurFit("Ce n'est pas un fichier .FIT.");
  }
  const decodeur = new Decoder(stream);
  if (!decodeur.checkIntegrity()) {
    throw new ErreurFit("Fichier .FIT endommagé (somme de contrôle invalide).");
  }

  const { messages, errors } = decodeur.read();
  if (errors.length > 0) {
    throw new ErreurFit(`Lecture du fichier .FIT impossible : ${errors[0]?.message ?? "erreur inconnue"}.`);
  }

  return {
    sessions: (messages.sessionMesgs ?? []) as unknown as SessionFit[],
    records: (messages.recordMesgs ?? []) as unknown as RecordFit[],
    evenements: (messages.eventMesgs ?? []) as unknown as EvenementFit[],
  };
}
