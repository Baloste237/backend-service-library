import type { Response } from 'express';

/** Réponse de succès : `{ success: true, data }`. */
export function ok<T>(res: Response, data: T, status = 200) {
  return res.status(status).json({ success: true, data });
}

/** Réponse de liste : `{ success: true, data, meta: { page, limit, total, totalPages } }`. */
export function paginated<T>(res: Response, items: T[], page: number, limit: number, total: number) {
  return res.status(200).json({
    success: true,
    data: items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}
