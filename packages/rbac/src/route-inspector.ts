import type { Express } from 'express';
import { GUARD, PUBLIC } from './marks.js';

export interface RouteInfo {
  method: string;
  path: string;
  guard?: string;
  public: boolean;
}

interface Layer {
  route?: { path: string; methods: Record<string, boolean>; stack: { handle: unknown }[] };
  handle: { stack?: Layer[] } & Record<symbol, unknown>;
  path?: string;
}

/**
 * Parcourt récursivement les routeurs (Express 4 et 5) et décrit chaque route : méthode, chemin, garde.
 * Limite : sous Express 5, le préfixe d'un routeur monté n'est pas conservé, le chemin d'une route imbriquée
 * est donc relatif à son routeur.
 */
export function listRoutes(app: Express): RouteInfo[] {
  const anyApp = app as unknown as { router?: { stack: Layer[] }; _router?: { stack: Layer[] } };
  const router = anyApp.router ?? anyApp._router;
  if (!router) return [];
  return walk(router.stack, '');
}

function walk(stack: Layer[], prefix: string): RouteInfo[] {
  const out: RouteInfo[] = [];
  for (const layer of stack) {
    if (layer.route) {
      const handlers = layer.route.stack.map((s) => s.handle as Record<symbol, unknown>);
      const guard = handlers.map((h) => h[GUARD] as string | undefined).find(Boolean);
      const isPublic = handlers.some((h) => h[PUBLIC] === true);
      for (const method of Object.keys(layer.route.methods)) {
        out.push({ method: method.toUpperCase(), path: prefix + layer.route.path, guard, public: isPublic });
      }
    } else if (layer.handle?.stack) {
      out.push(...walk(layer.handle.stack, prefix + (layer.path ?? '')));
    }
  }
  return out;
}

/** Routes sans garde ni déclaration publique. À vérifier en test : la liste doit toujours être vide. */
export function unguardedRoutes(app: Express): RouteInfo[] {
  return listRoutes(app).filter((r) => !r.guard && !r.public);
}
