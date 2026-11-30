# @loicst237/errors

Erreur applicative et gestionnaire d'erreurs pour Express. Toute réponse d'échec a la même forme, et une erreur inattendue ne divulgue jamais son détail au client.

## Installation

```bash
npm install @loicst237/errors
```

`express` (4 ou 5) est une dépendance parente facultative : le paquet n'en utilise que les types.

## Utilisation

```ts
import express from 'express';
import { AppError, createErrorHandler, notFoundHandler } from '@loicst237/errors';

const app = express();

app.get('/users/:id', () => {
  throw AppError.notFound('USER_NOT_FOUND', 'Utilisateur introuvable');
});

app.use(notFoundHandler);        // après les routes : 404 ROUTE_NOT_FOUND
app.use(createErrorHandler());   // en dernier
```

Réponse pour l'erreur ci-dessus :

```json
{ "success": false, "error": { "code": "USER_NOT_FOUND", "message": "Utilisateur introuvable" } }
```

## API

| Élément | Rôle |
|---|---|
| `AppError(code, status, message, details?)` | erreur applicative ; fabriques `badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict` |
| `createErrorHandler(logger?)` | gestionnaire Express ; `AppError` rendue telle quelle, JSON invalide en 400, corps trop gros en 413, le reste en 500 générique |
| `notFoundHandler` | transforme une route inconnue en `ROUTE_NOT_FOUND` |
| `formatZodIssues(error)` | convertit les problèmes d'une erreur Zod en `[{ field, message }]` |
| `Logger`, `consoleLogger` | interface de journal ; le détail d'une erreur inattendue n'est écrit que là |

## Licence

MIT
