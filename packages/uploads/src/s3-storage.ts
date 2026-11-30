import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { FileStorage, StoredFileInput } from './types.js';

/** Sous-ensemble du client S3 utilisé ici (permet un double de test). */
export interface S3Like {
  send(command: PutObjectCommand | DeleteObjectCommand): Promise<unknown>;
}

export interface S3StorageOptions {
  bucket: string;
  /** Base publique du bucket (domaine R2 public, CDN Supabase...). */
  publicBaseUrl: string;
  client: S3Like;
}

/** Stockage objet compatible S3 (R2, Supabase Storage, MinIO...). Les fichiers survivent aux redéploiements. */
export class S3FileStorage implements FileStorage {
  constructor(private readonly options: S3StorageOptions) {}

  async save({ folder, buffer, contentType, extension }: StoredFileInput) {
    const key = `${folder}/${randomUUID()}.${extension}`;
    await this.options.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return key;
  }

  url(key: string) {
    return `${this.options.publicBaseUrl.replace(/\/$/, '')}/${key}`;
  }

  async delete(key: string) {
    // La suppression d'une clé absente réussit côté S3 : comportement idempotent.
    await this.options.client.send(new DeleteObjectCommand({ Bucket: this.options.bucket, Key: key }));
  }
}

export interface S3Config {
  /** Point d'accès personnalisé (R2, MinIO...) ; absent pour AWS. */
  endpoint?: string;
  region: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicBaseUrl?: string;
}

/** Construit le stockage S3 réel ; exige `bucket`, `accessKeyId`, `secretAccessKey` et `publicBaseUrl`. */
export function createS3Storage(config: S3Config): S3FileStorage {
  const missing = (['bucket', 'accessKeyId', 'secretAccessKey', 'publicBaseUrl'] as const).filter((k) => !config[k]);
  if (missing.length) throw new Error(`Configuration S3 incomplète : ${missing.join(', ')}`);
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint || undefined,
    forcePathStyle: Boolean(config.endpoint),
    credentials: { accessKeyId: config.accessKeyId!, secretAccessKey: config.secretAccessKey! },
  });
  return new S3FileStorage({ bucket: config.bucket!, publicBaseUrl: config.publicBaseUrl!, client });
}
