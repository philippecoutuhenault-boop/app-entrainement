import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase simulé, en mémoire, pour les lectures de getZonesAt :
 * from(table).select().eq().lte().order().limit().maybeSingle().
 * Applique réellement les filtres, pour tester le choix du seuil.
 */
export function clientSimule(tables: Record<string, Record<string, unknown>[]>) {
  const appels: { table: string; filtres: string[] }[] = [];

  const client = {
    from(table: string) {
      let lignes = [...(tables[table] ?? [])];
      const filtres: string[] = [];
      appels.push({ table, filtres });
      const requete = {
        select() {
          return requete;
        },
        eq(col: string, val: unknown) {
          filtres.push(`${col}=${String(val)}`);
          lignes = lignes.filter((l) => l[col] === val);
          return requete;
        },
        lte(col: string, val: string) {
          filtres.push(`${col}<=${val}`);
          lignes = lignes.filter((l) => String(l[col]) <= val);
          return requete;
        },
        order(col: string, { ascending }: { ascending: boolean }) {
          lignes.sort((a, b) => {
            const c = String(a[col]).localeCompare(String(b[col]));
            return ascending ? c : -c;
          });
          return requete;
        },
        limit(n: number) {
          lignes = lignes.slice(0, n);
          return requete;
        },
        async maybeSingle() {
          return { data: lignes[0] ?? null, error: null };
        },
      };
      return requete;
    },
  };

  return { client: client as unknown as SupabaseClient, appels };
}

/** Client simulé qui répond toujours par une erreur. */
export function clientEnErreur(message: string) {
  const requete: Record<string, unknown> = {};
  for (const m of ["select", "eq", "lte", "order", "limit"]) requete[m] = () => requete;
  requete.maybeSingle = async () => ({ data: null, error: { message } });
  return { from: () => requete } as unknown as SupabaseClient;
}
