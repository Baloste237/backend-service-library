/** Utilisateur authentifié rattaché à la requête (`req.user`). Le rôle est défini par le projet. */
export interface AuthUser {
  id: string;
  role: string;
  email?: string;
}

/** Vérifie un jeton d'accès : renvoie l'utilisateur, ou `null` si le jeton est invalide ou expiré. */
export type TokenVerifier = (token: string) => AuthUser | null;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
