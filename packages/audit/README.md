# @loicst237/audit

Journal d'audit pour une API : enregistrement qui ne fait jamais échouer l'opération appelante, filtrage automatique des secrets, et consultation avec résolution des noms d'acteurs. Le paquet ne connaît ni votre base ni vos routes : vous lui fournissez un **stockage**.

## Installation

```bash
npm install @loicst237/audit @loicst237/errors
```

`@loicst237/errors` est une dépendance parente (une seule copie de `AppError`).

## Utilisation

```ts
import { createAuditQueryService, createAuditRecorder } from '@loicst237/audit';

// Le projet implémente le stockage sur sa base (Prisma, SQL...).
const store = {
  create: (entry) => db.auditLog.create({ data: entry }),
  list: (query) => /* { items, total } filtrés et paginés */,
  findById: (id) => db.auditLog.findUnique({ where: { id } }),
  summary: () => /* compteurs */,
};

// Écriture : ne rejette jamais, retire les champs sensibles des métadonnées.
const audit = createAuditRecorder(store);
await audit.record({
  action: 'USER_LOGIN',
  module: 'auth',
  actorId: 'u1',
  metadata: { email: 'a@b.fr', password: 'jamais enregistré' },
});

// Lecture : les noms d'acteurs manquants sont résolus en une requête par page.
const query = createAuditQueryService(store, async (ids) => new Map(/* id -> nom */));
const { items, total } = await query.list({ page: 1 });
const entry = await query.get('id-inconnu'); // AppError 404 AUDIT_ENTRY_NOT_FOUND
```

## Garanties

- **L'audit ne bloque jamais l'opération** : si l'écriture échoue, l'erreur est journalisée (console par défaut, ou le `logger` fourni) et `record` se termine normalement.
- **Aucun secret dans le journal** : les clés `password`, `secret`, `token`, `hash` (et leurs variantes, y compris imbriquées) sont retirées des métadonnées. La règle est remplaçable par `forbiddenKeys`.
- **Journal en lecture seule** : le service de consultation n'a ni modification ni suppression.
- **Aucune donnée fictive** : un journal vide renvoie une liste vide.
- Le routage HTTP (`GET /audit-logs`) et son contrôle de rôle restent dans votre projet : appliquez-y vos gardes (par exemple `@loicst237/rbac`) et ne créez **aucune** route d'écriture.

## API

| Élément | Rôle |
|---|---|
| `createAuditRecorder(store, { logger?, forbiddenKeys? })` | enregistreur ; `record(entry)` ne rejette jamais |
| `sanitizeMetadata(valeur, regle?)`, `DEFAULT_FORBIDDEN_KEYS` | filtrage récursif des clés sensibles |
| `createAuditQueryService(store, resolveActorNames)` | `list`, `get` (404 si absent), `summary` |
| `AuditWriteStore`, `AuditReadStore`, `AuditRow`, `AuditEntryInput` | contrats à implémenter ou à utiliser |

## Licence

MIT
