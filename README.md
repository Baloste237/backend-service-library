# backend-service-library

Socle technique réutilisable pour API Express, publié en paquets npm indépendants sous le scope `@loicst237`.

## Installer un paquet

```bash
npm install @loicst237/<nom>
```

Aucun jeton ni fichier `.npmrc` n'est nécessaire : les paquets sont publics sur npmjs.com.

## Paquets prévus

| Paquet | Rôle |
|---|---|
| `@loicst237/errors` | erreur applicative et gestionnaire d'erreurs Express |
| `@loicst237/validation` | validation Zod, pagination bornée, réponses uniformes |
| `@loicst237/auth` | jetons, mots de passe, middleware d'authentification |
| `@loicst237/rbac` | permissions par rôles, `authorize`, propriétaire ou administrateur |
| `@loicst237/audit` | enregistrement d'audit tolérant à l'échec |
| `@loicst237/uploads` | stockage de fichiers (disque, S3), signature d'image |
| `@loicst237/http-security` | en-têtes, CORS, limiteurs de débit, santé |

Ils sont extraits un par un du projet `projet_teck_equipement` après y avoir été éprouvés.

## Conventions

- **Aucune dépendance à un projet** : un paquet ne connaît ni schéma de base, ni rôles, ni routes d'un projet. Tout ce qui est propre au projet (secret, table de permissions, stockage) est injecté.
- **Une règle de lint l'impose** : un import qui sort du dossier du paquet, ou qui vise l'intérieur d'un autre paquet (`@loicst237/x/src/...`), fait échouer `pnpm lint`.
- **Dépendances parentes** : `express`, `zod` et autres bibliothèques hôtes sont des `peerDependencies`, jamais embarquées.
- **ESM et CJS** avec déclarations de types, construits par `tsup`.
- **Versionnage sémantique indépendant** par paquet avec [Changesets](https://github.com/changesets/changesets) : `pnpm changeset` pour déclarer un changement.
- **Créer un paquet** : copier `packages/_template`, renommer, ajouter un README avec un exemple minimal testé.

## Développer

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm build && pnpm test
pnpm check:pack      # contenu publié : aucun secret, .env ni test
pnpm check:install   # installe chaque paquet dans un projet vierge et le charge en ESM et en CJS
```

Node 22.13 ou plus pour développer (exigence de pnpm 11) ; les paquets visent Node 20 ou plus.

## Publication

Automatique depuis `main` (workflow `Release`) : Changesets ouvre une « Pull Request de version », puis publie à sa fusion, avec provenance npm. Sans secret `NPM_TOKEN`, rien n'est publié. Le contenu de chaque paquet est contrôlé par `pnpm check:pack` (aucun secret, `.env` ni test).

## Licence

[MIT](./LICENSE)
