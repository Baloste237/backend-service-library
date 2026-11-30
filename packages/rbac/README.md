# @loicst237/rbac

Autorisation par rôles pour Express. Vous fournissez la table « action → rôles autorisés » de votre projet ; le paquet fournit les gardes et un inspecteur qui repère toute route oubliée sans garde.

## Installation

```bash
npm install @loicst237/rbac @loicst237/auth @loicst237/errors
```

`@loicst237/auth` (identité `req.user`) et `@loicst237/errors` sont des dépendances parentes. `express` (4 ou 5) est facultatif.

## Utilisation

```ts
import { authenticate, createTokenService } from '@loicst237/auth';
import { createErrorHandler } from '@loicst237/errors';
import { createRbac, publicRoute, unguardedRoutes } from '@loicst237/rbac';
import express from 'express';

const tokens = createTokenService({ secret: process.env.JWT_SECRET!, roles: ['ADMIN', 'EMPLOYE'] });

const rbac = createRbac({
  permissions: {
    'equipment:read': ['ADMIN', 'EMPLOYE'],
    'equipment:write': ['ADMIN'],
  },
});

const app = express();
app.get('/health', publicRoute(), (_req, res) => void res.json({ status: 'ok' }));
app.get('/equipment', authenticate(tokens.verifyAccessToken), rbac.authorize('equipment:read'), (_req, res) => void res.json([]));
app.post('/equipment', authenticate(tokens.verifyAccessToken), rbac.authorize('equipment:write'), (_req, res) => void res.status(201).json({}));
app.use(createErrorHandler());

// Dans un test : aucune route ne doit rester sans garde.
expect(unguardedRoutes(app)).toEqual([]);
```

Sans jeton la réponse est 401 ; avec un jeton valide mais un rôle insuffisant, 403.

## API

| Élément | Rôle |
|---|---|
| `createRbac({ permissions, adminRole? })` | construit les gardes depuis votre table ; `adminRole` vaut `ADMIN` par défaut |
| `rbac.authorize(action)` | 401 sans identité, 403 si le rôle n'est pas autorisé ; lève dès la définition si l'action est absente de la table |
| `rbac.ownerOrAdmin(resolveOwnerId)` | autorise l'administrateur ou le propriétaire de la ressource |
| `rbac.ownerOrAllowed(action, resolveOwnerId)` | autorise le propriétaire ou tout rôle autorisé pour l'action |
| `rbac.isAllowed(action, role)` | test pur, utile pour vérifier votre matrice |
| `authenticatedOnly()` | route réservée aux connectés, sans restriction de rôle |
| `publicRoute()` | déclare explicitement une route publique |
| `listRoutes(app)`, `unguardedRoutes(app)` | inspecteur : liste les routes et leur garde ; `unguardedRoutes` doit rester vide |

## Limites

- Les gardes lisent `req.user` : placez `authenticate` avant elles.
- Sous Express 5, le préfixe d'un routeur monté n'est pas conservé : le chemin d'une route imbriquée est relatif à son routeur. La détection des routes sans garde n'est pas affectée.

## Licence

MIT
