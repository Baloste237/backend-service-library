# @loicst237/uploads

Téléversement de fichiers pour Express : réception d'une image avec **vérification de son contenu réel**, taille bornée, et stockage interchangeable (disque local ou stockage objet S3).

## Installation

```bash
npm install @loicst237/uploads @loicst237/errors
# Uniquement si vous utilisez S3 :
npm install @aws-sdk/client-s3
```

`@loicst237/errors` est une dépendance parente. Le SDK AWS est facultatif : il n'est chargé que par `@loicst237/uploads/s3`, jamais par l'entrée principale.

## Utilisation

```ts
import { createErrorHandler } from '@loicst237/errors';
import { imageUpload, LocalFileStorage } from '@loicst237/uploads';
import express from 'express';

const storage = new LocalFileStorage('./uploads', 'http://localhost:3000');

const app = express();
app.use('/uploads', express.static('./uploads')); // sert le dossier racine du stockage local

app.post('/avatar', imageUpload('avatar', { maxBytes: 1024 * 1024 }), async (req, res) => {
  const { buffer, contentType, extension } = req.image!;
  const key = await storage.save({ folder: 'avatars', buffer, contentType, extension });
  res.json({ url: storage.url(key) });
});

app.use(createErrorHandler());
```

En production avec S3 (R2, Supabase Storage, MinIO...), remplacez le stockage :

```ts
import { createS3Storage } from '@loicst237/uploads/s3';

const storage = createS3Storage({
  region: 'auto',
  endpoint: process.env.S3_ENDPOINT,
  bucket: process.env.S3_BUCKET,
  accessKeyId: process.env.S3_ACCESS_KEY_ID,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  publicBaseUrl: process.env.S3_PUBLIC_BASE_URL,
});
```

`createS3Storage` lève une erreur nommant les variables manquantes. Sur un hébergeur à disque éphémère (Render gratuit), utilisez S3 : les fichiers du disque local disparaissent à chaque redéploiement.

## Sécurité

- **Le type annoncé par le client est ignoré.** Le vrai type est déduit de la signature binaire (JPEG, PNG, WebP, GIF). Un fichier PHP ou SVG renommé `.png` est refusé (400 `INVALID_IMAGE`).
- **Taille bornée** (2 Mo par défaut) : 413 `FILE_TOO_LARGE`.
- **Pas de sortie du dossier racine** : le stockage local refuse toute clé ou tout dossier contenant `../`.
- Les clés sont générées (`dossier/uuid.ext`) : le nom du fichier envoyé par le client n'est jamais utilisé.

## API

| Élément | Rôle |
|---|---|
| `imageUpload(champ?, { maxBytes? })` | middleware ; renseigne `req.image` (`buffer`, `contentType`, `extension`) |
| `detectImage(buffer)` | type réel d'une image par sa signature, ou `null` |
| `FileStorage` | interface : `save`, `url`, `delete` (idempotent) |
| `LocalFileStorage(rootDir, publicBaseUrl)` | disque local ; URL `…/uploads/<clé>` |
| `createS3Storage(config)`, `S3FileStorage` | stockage S3 (`@loicst237/uploads/s3`) |

## Licence

MIT
