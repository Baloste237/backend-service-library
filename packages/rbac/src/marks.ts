import type { RequestHandler } from 'express';

/** Marque posée sur un middleware de garde : sert à l'inspecteur de routes. */
export const GUARD = Symbol.for('@loicst237/rbac.guard');
/** Marque posée sur une route déclarée publique. */
export const PUBLIC = Symbol.for('@loicst237/rbac.public');

export type Marked = RequestHandler & { [GUARD]?: string; [PUBLIC]?: true };

export function markGuard<T extends RequestHandler>(handler: T, name: string): T {
  (handler as Marked)[GUARD] = name;
  return handler;
}

export function markPublic<T extends RequestHandler>(handler: T): T {
  (handler as Marked)[PUBLIC] = true;
  return handler;
}
