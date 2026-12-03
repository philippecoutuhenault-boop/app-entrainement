/**
 * Charge en natation. Pur, sans accès à la base.
 * IF = vitesse / vitesse CSS (CSS en s / 100 m → 100 / CSS m/s);
 * sTSS = durée_h × IF³ × 100.
 */

export function vitesseCssMs(cssS100m: number): number {
  return cssS100m > 0 ? 100 / cssS100m : 0;
}

export function sTss(dureeS: number, vitesseMs: number, cssS100m: number): number {
  const css = vitesseCssMs(cssS100m);
  if (dureeS <= 0 || vitesseMs <= 0 || css <= 0) return 0;
  return (dureeS / 3600) * (vitesseMs / css) ** 3 * 100;
}
