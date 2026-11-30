# @loicst237/validation

Validation des requêtes Express avec Zod, pagination bornée et réponses JSON uniformes. Les erreurs de validation sont des `AppError` de [`@loicst237/errors`](../errors) : le gestionnaire d'erreurs les met en forme.

## Installation

```bash
npm install @loicst237/validation @loicst237/errors zod
```

`@loicst237/errors` et `zod` (version 4) sont des dépendances parentes : le projet les installe, ce qui garantit une seule copie de `AppError`. `express` (4 ou 5) est facultatif, seuls ses types sont utilisés.

## Utilisation

```ts
import { createErrorHandler } from '@loicst237/errors';
import { createPaginationSchema, ok, paginated, validate } from '@loicst237/validation';
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const listQuery = createPaginationSchema({ defaultLimit: 10, maxLimit: 50 });

app.get('/items', validate({ query: listQuery }), (req, res) => {
  const { page, limit } = req.query as unknown as { page: number; limit: number };
  paginated(res, ['a', 'b'], page, limit, 2);
});

app.post('/items', validate({ body: z.object({ name: z.string().min(2) }) }), (req, res) => {
  ok(res, req.body, 201);
});

app.use(createErrorHandler());
```

Un corps invalide donne un 400 :

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Données invalides",
  "details": [{ "field": "body.name", "message": "..." }] } }
```

## API

| Élément | Rôle |
|---|---|
| `validate({ body?, params?, query? })` | middleware ; remplace chaque partie par sa version parsée, cumule les erreurs, préfixe le champ par la partie |
| `createPaginationSchema({ defaultLimit?, maxLimit? })` | schéma `page`, `limit`, `sortOrder` ; la limite est ramenée au plafond (20 et 100 par défaut) |
| `paginationSchema` | schéma avec les valeurs par défaut |
| `toSkipTake`, `sliceForPage` | calcul de `skip` / `take` ou découpage en mémoire |
| `resolveSort(demandé, autorisés, repli)` | tri sûr : liste blanche de champs |
| `ok(res, data, status?)`, `paginated(res, items, page, limit, total)` | réponses `{ success: true, data, meta? }` |

## Licence

MIT
