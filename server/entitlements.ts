import type { Store } from './database.ts';
import { assert } from './security.ts';
type Entitlement = { features: Record<string, boolean>; limits: Record<string, number> };
export function entitlement(store: Store, workspace: string): Entitlement {
  const row = store.platform.get<{ features: string; limits: string | null }>('SELECT c.features,p.limits FROM workspace_contracts c LEFT JOIN plans p ON p.id=c.plan_id WHERE c.workspace_id=?', workspace);
  return { features: row ? JSON.parse(row.features) : {}, limits: row?.limits ? JSON.parse(row.limits) : {} };
}
export function requireFeature(store: Store, workspace: string, feature: string) {
  assert(entitlement(store, workspace).features[feature] !== false, 403, 'Este recurso está desativado no contrato deste ambiente.');
}
export function requireCapacity(store: Store, workspace: string, resource: string, count: number) {
  const limit = entitlement(store, workspace).limits[resource];
  if (limit === undefined) return;
  assert(Number.isSafeInteger(limit) && limit >= 0, 403, 'O limite deste recurso precisa ser revisado na plataforma.');
  assert(count < limit, 409, 'O limite de ' + resource + ' contratado foi atingido.');
}
