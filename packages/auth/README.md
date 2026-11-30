# @loicst237/auth

Authentification pour Express : jetons d'accès JWT, jetons de rafraîchissement opaques, hachage de mots de passe et middleware `authenticate`. Le paquet ne connaît ni votre base de données ni vos rôles : vous lui donnez le secret et la liste des rôles.

## Installation

```bash
npm install @loicst237/auth @loicst237/errors
```

`@loicst237/errors` est une dépendance parente (une seule copie de `AppError`). `express` (4 ou 5) est facultatif : seuls ses types sont utilisés. Le hachage s'appuie sur `bcrypt`, un module natif.

## Utilisation

```ts
import { createErrorHandler } from '@loicst237/errors';
import { actorOf, authenticate, createTokenService, hashPassword, verifyPassword } from '@loicst237/auth';
import express from 'express';

const tokens = createTokenService({
  secret: process.env.JWT_SECRET!, // obligatoire, 16 caractères minimum, aucune valeur de repli
  roles: ['ADMIN', 'EMPLOYE'],     // les rôles de votre projet
  accessTokenTtl: '15m',
});

const hash = await hashPassword('Secret123!');
await verifyPassword('Secret123!', hash); // true

const app = express();
app.get('/me', authenticate(tokens.verifyAccessToken), (req, res) => {
  res.json({ id: actorOf(req).id });
});
app.use(createErrorHandler());

const accessToken = tokens.signAccessToken({ id: 'u1', role: 'ADMIN' });
```

## Sécurité

- **Pas de secret, pas de démarrage** : `createTokenService` lève une erreur si le secret est absent ou fait moins de 16 caractères.
- Un jeton est refusé s'il est falsifié, expiré, sans sujet, signé avec un autre secret, d'algorithme `none`, ou porteur d'un rôle absent de `roles`.
- Les jetons de rafraîchissement sont aléatoires (48 octets) ; **stockez uniquement `tokenHash`**, jamais le jeton.
- `verifyAgainstDummy` égalise le temps de réponse quand le compte est inconnu ou désactivé : appelez-la au lieu de sauter la comparaison.
- La réponse d'échec doit être identique pour un e-mail inconnu, un mauvais mot de passe et un compte désactivé : c'est à votre service de connexion de l'imposer.

## API

| Élément | Rôle |
|---|---|
| `createTokenService({ secret, roles, accessTokenTtl?, refreshTokenTtlDays? })` | `signAccessToken`, `verifyAccessToken`, `newRefreshToken` |
| `hashToken(token)` | empreinte SHA-256 d'un jeton opaque |
| `hashPassword(plain, rounds?)`, `verifyPassword(plain, hash)` | bcrypt (coût 10 par défaut) |
| `verifyAgainstDummy(plain, rounds?)` | comparaison factice, renvoie toujours `false` |
| `authenticate(verify)` | middleware : 401 `UNAUTHORIZED` sans jeton, 401 `INVALID_TOKEN` si invalide ; renseigne `req.user` |
| `actorOf(req)` | utilisateur de la requête, derrière `authenticate` |
| `AuthUser`, `TokenVerifier` | types ; `req.user` est déclaré globalement (`Express.Request`) |

`AuthUser.role` est une chaîne : affinez-la dans votre projet si besoin.

## Licence

MIT
