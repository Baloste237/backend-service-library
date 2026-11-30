/** Valeur JSON sérialisable (métadonnées d'une entrée). */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined };

/** Entrée à consigner. `module` désigne le domaine d'origine (par exemple `auth`, `equipment`). */
export interface AuditEntryInput {
  action: string;
  module: string;
  entity?: string | null;
  entityId?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  metadata?: JsonValue;
}

/** Ligne du journal telle que la renvoie le stockage du projet. */
export interface AuditRow {
  id: string;
  action: string;
  module: string;
  entity: string | null;
  entityId: string | null;
  actorId: string | null;
  actorName: string | null;
  metadata: unknown;
  createdAt: Date;
}

/** Écriture : à implémenter par le projet (Prisma, SQL, fichier...). */
export interface AuditWriteStore {
  create(entry: AuditEntryInput): Promise<unknown>;
}

/** Lecture : à implémenter par le projet. `Query` est la forme de ses filtres (pagination, recherche...). */
export interface AuditReadStore<Row extends AuditRow = AuditRow, Query = unknown, Summary = unknown> {
  list(query: Query): Promise<{ items: Row[]; total: number }>;
  findById(id: string): Promise<Row | null>;
  summary(): Promise<Summary>;
}
