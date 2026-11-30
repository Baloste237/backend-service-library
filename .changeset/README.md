# Notes de version

Chaque changement destiné à une publication doit être déclaré par une note de version :

```bash
pnpm changeset
```

Choisissez les paquets concernés et le type de montée (major, minor, patch). Les paquets sont versionnés indépendamment (versionnage sémantique). La publication est automatique après fusion de la « Pull Request de version ».
