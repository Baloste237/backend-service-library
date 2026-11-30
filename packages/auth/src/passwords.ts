import bcrypt from 'bcrypt';

/** Coût de hachage par défaut. */
export const DEFAULT_ROUNDS = 10;

export const hashPassword = (plain: string, rounds = DEFAULT_ROUNDS) => bcrypt.hash(plain, rounds);

export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

const dummyHashes = new Map<number, Promise<string>>();

/**
 * Compare le mot de passe à un hachage factice lorsque le compte est inconnu ou désactivé :
 * le temps de réponse reste comparable à celui d'un vrai compte et ne révèle pas son existence.
 * Renvoie toujours `false`.
 */
export async function verifyAgainstDummy(plain: string, rounds = DEFAULT_ROUNDS): Promise<false> {
  let dummy = dummyHashes.get(rounds);
  if (!dummy) {
    dummy = bcrypt.hash('mot-de-passe-factice-non-utilisable', rounds);
    dummyHashes.set(rounds, dummy);
  }
  await bcrypt.compare(plain, await dummy);
  return false;
}
