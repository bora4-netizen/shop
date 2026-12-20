import { now } from './db';
import { newId } from './security';
import type { AppRequest } from './http';

type Db = AppRequest['db'];

export function logActivity(
  db: Db,
  req: AppRequest,
  action: string,
  entity: string,
  entityId?: string | null,
  details: Record<string, unknown> = {},
): void {
  const actor = req.user;
  db.prepare(`
    INSERT INTO activity_log (id, actor_id, actor_name, action, entity, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(newId('act'), actor?.id ?? null, actor?.name ?? 'System', action, entity, entityId ?? null, JSON.stringify(details), now());
}
