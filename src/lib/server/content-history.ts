/**
 * Content history: full before/after snapshots for product and
 * site-content mutations (audit_logs keeps the human diff; this table
 * keeps enough to inspect or roll back a change). Written inside the
 * same transaction as the mutation wherever the caller has one, so a
 * change never lands without its history row.
 */
export type HistoryExecutor = (
  text: string,
  params: unknown[],
) => Promise<unknown>;

export interface ContentHistoryEntry {
  entity: string;
  entityId: string;
  action: string;
  actor: string;
  actorRole?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

export async function recordContentHistory(
  exec: HistoryExecutor,
  entry: ContentHistoryEntry,
): Promise<void> {
  await exec(
    `INSERT INTO content_history
       (entity, entity_id, action, actor, actor_role, before_json, after_json)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)`,
    [
      entry.entity, entry.entityId, entry.action, entry.actor,
      entry.actorRole ?? "",
      entry.before ? JSON.stringify(entry.before) : null,
      entry.after ? JSON.stringify(entry.after) : null,
    ],
  );
}

/** Adapt a pg PoolClient (rows on .rows) to a HistoryExecutor. */
export function clientExecutor(client: {
  query: (text: string, params: unknown[]) => Promise<unknown>;
}): HistoryExecutor {
  return (text, params) => client.query(text, params);
}
