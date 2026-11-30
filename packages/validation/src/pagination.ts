import { z } from 'zod';

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface PaginationOptions {
  /** Taille de page par défaut (20). */
  defaultLimit?: number;
  /** Taille de page maximale : toute valeur supérieure est ramenée à ce plafond (100). */
  maxLimit?: number;
}

/** Construit le schéma de pagination `page`, `limit`, `sortOrder` avec une limite bornée. */
export function createPaginationSchema({ defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT }: PaginationOptions = {}) {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .default(defaultLimit)
      .transform((v) => Math.min(v, maxLimit)),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  });
}

/** Schéma avec les valeurs par défaut (20 par page, 100 au maximum). */
export const paginationSchema = createPaginationSchema();

export type Pagination = z.infer<typeof paginationSchema>;

/** Construit `skip` / `take` (Prisma, SQL) à partir de `page` et `limit` déjà validés. */
export function toSkipTake({ page, limit }: { page: number; limit: number }) {
  return { skip: (page - 1) * limit, take: limit };
}

/** Tri sûr : n'accepte qu'un champ de la liste blanche, sinon renvoie la valeur de repli. */
export function resolveSort<T extends string>(requested: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(requested as T) ? (requested as T) : fallback;
}

/** Extrait la page demandée d'une liste déjà chargée en mémoire. */
export function sliceForPage<T>(items: T[], { page, limit }: { page: number; limit: number }) {
  const { skip, take } = toSkipTake({ page, limit });
  return items.slice(skip, skip + take);
}
