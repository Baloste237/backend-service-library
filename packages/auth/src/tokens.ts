import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AuthUser } from './types.js';

/** Longueur minimale du secret de signature. */
export const MIN_SECRET_LENGTH = 16;

const ALGORITHM = 'HS256' as const;

export interface TokenConfig<R extends string = string> {
  /** Secret de signature, fourni par le projet. Aucune valeur de repli : absent ou trop court, l'initialisation échoue. */
  secret: string;
  /** Rôles reconnus par le projet : un jeton portant un autre rôle est refusé. */
  roles: readonly R[];
  /** Durée de vie du jeton d'accès, au format de `jsonwebtoken` (par exemple `15m`). Défaut : `15m`. */
  accessTokenTtl?: string;
  /** Durée de vie du jeton de rafraîchissement en jours. Défaut : 7. */
  refreshTokenTtlDays?: number;
}

/** Hachage SHA-256 d'un jeton opaque : seule l'empreinte est stockée, jamais le jeton lui-même. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function createTokenService<R extends string>(config: TokenConfig<R>) {
  const { secret, roles, accessTokenTtl = '15m', refreshTokenTtlDays = 7 } = config;
  if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `Secret JWT manquant ou trop court : ${MIN_SECRET_LENGTH} caractères minimum, sans valeur de repli.`,
    );
  }

  return {
    signAccessToken(user: { id: string; role: R; email?: string }): string {
      return jwt.sign({ role: user.role, email: user.email }, secret, {
        subject: user.id,
        expiresIn: accessTokenTtl as jwt.SignOptions['expiresIn'],
        algorithm: ALGORITHM,
      });
    },

    /** Renvoie l'utilisateur du jeton, ou `null` s'il est invalide, falsifié, expiré ou d'un rôle inconnu. */
    verifyAccessToken(token: string): (AuthUser & { role: R }) | null {
      try {
        const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
        if (typeof payload === 'string' || !payload.sub) return null;
        const role = payload.role as R | undefined;
        if (!role || !roles.includes(role)) return null;
        return { id: payload.sub, role, email: typeof payload.email === 'string' ? payload.email : undefined };
      } catch {
        return null;
      }
    },

    /** Jeton de rafraîchissement opaque (48 octets aléatoires) avec son empreinte et son expiration. */
    newRefreshToken() {
      const token = randomBytes(48).toString('base64url');
      const expiresAt = new Date(Date.now() + refreshTokenTtlDays * 24 * 60 * 60 * 1000);
      return { token, tokenHash: hashToken(token), expiresAt };
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;
