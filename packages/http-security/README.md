# @loicst237/http-security

Protections HTTP pour une API Express : en-têtes de sécurité, CORS à origines explicites, limiteurs de débit, proxy de confiance et sonde de santé. Chaque brique est indépendante et paramétrée par le projet.

## Installation

```bash
npm install @loicst237/http-security @loicst237/errors
```

`@loicst237/errors` est une dépendance parente. `helmet`, `cors` et `express-rate-limit` sont fournis par le paquet. `express` (4 ou 5) est facultatif : seuls ses types sont utilisés.

## Utilisation

```ts
import { createCors, createRateLimiter, healthHandler, securityHeaders, trustProxy } from '@loicst237/http-security';
import express from 'express';

const app = express();

trustProxy(app, 1); // 1 proxy : celui de l'hébergeur (Render)
app.use(securityHeaders());
app.use(createCors({ origins: process.env.CORS_ORIGIN })); // "https://a.fr,https://b.fr"

// La sonde de santé AVANT les limiteurs : elle n'est jamais bloquée.
app.get('/health', healthHandler({ check: () => db.$queryRaw`SELECT 1` }));

app.use(createRateLimiter({ max: 300 })); // limite globale
app.post('/auth/login', createRateLimiter({ max: 10, message: 'Trop de tentatives' }), login);
```

## Garanties

- **Pas de CORS ouvert** : le joker `*` est refusé dès l'initialisation, et sans origine configurée aucune origine n'est autorisée.
- **IP cliente réelle** : sans `trustProxy`, tous les clients partagent l'IP du proxy et la limitation de débit s'applique à tout le monde à la fois. Avec 1 proxy, le compteur est par adresse du client.
- **Limite dépassée** : 429 `RATE_LIMITED` au format d'erreur uniforme, avec les en-têtes `RateLimit` standards.
- **Santé** : 200 si la dépendance répond, 503 `SERVICE_UNAVAILABLE` sinon, sans divulguer la cause (écrite dans le journal technique). Déclarez-la route publique (par exemple avec `publicRoute()` de `@loicst237/rbac`).
- Les limiteurs sont **en mémoire** : avec plusieurs instances, chacune compte séparément. Pour un compteur partagé, passez par un magasin externe (Redis) dans votre projet.

## API

| Élément | Rôle |
|---|---|
| `securityHeaders(options?)` | en-têtes `helmet`, politique `cross-origin` pour les ressources par défaut |
| `createCors({ origins, credentials?, exposedHeaders? })` | CORS à origines explicites ; `parseOrigins(chaine)` pour une variable d'environnement |
| `createRateLimiter({ max, windowMs?, message? })` | limiteur par IP ; un limiteur par usage (global, authentification, public) |
| `trustProxy(app, hops)` | nombre de proxys de confiance ; masque `X-Powered-By` |
| `healthHandler({ check, logger? })` | sonde de santé |

## Licence

MIT
