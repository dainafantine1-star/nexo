import{prepareUpgradeBackup}from'./upgrade-backup.ts';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync, readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomUUID, randomBytes } from 'node:crypto';
import { passwordHash, encrypt, decrypt, assert, token } from './security.ts';
export type Data = Record<string, unknown>;
export type Entry = { id: string; created_at: string; updated_at: string; [key: string]: unknown };
export type Workspace = { id: string; agency_id: string; slug: string; name: string; segment: string; status: string; management_allowed: number; monthly_cents: number; created_at: string };
export type Session = { token_hash: string; actor_id: string; agency_id: string; workspace_id: string | null; role: 'agency' | 'client'; csrf: string; expires_at: number; name?: string; user_role?: string; permissions?:string[];session_bound?:boolean };
export type User = { id: string; name: string; email: string; password_hash: string; role?: string; agency_id?: string };
export class Sql {
  db: DatabaseSync; private depth = 0;
  constructor(file: string, migrationDirectory: string) {
    this.db = new DatabaseSync(file); this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    for (const name of readdirSync(migrationDirectory).filter(x => x.endsWith('.sql')).sort()) {
      if (this.get('SELECT name FROM schema_migrations WHERE name=?', name)) continue;
      this.transaction(() => { this.db.exec(readFileSync(join(migrationDirectory, name), 'utf8').replace(/^\uFEFF/, '')); this.run('INSERT INTO schema_migrations VALUES(?,?)', name, new Date().toISOString()); });
    }
  }
  get<T = Data>(sql: string, ...args: SQLInputValue[]): T | undefined { return this.db.prepare(sql).get(...args) as unknown as T | undefined; }
  all<T = Data>(sql: string, ...args: SQLInputValue[]): T[] { return this.db.prepare(sql).all(...args) as unknown as T[]; }
  run(sql: string, ...args: SQLInputValue[]) { return this.db.prepare(sql).run(...args); }
  transaction<T>(fn: () => T): T { if (this.depth) return fn(); this.db.exec('BEGIN IMMEDIATE'); this.depth++; try { const result = fn(); this.db.exec('COMMIT'); return result; } catch (error) { this.db.exec('ROLLBACK'); throw error; } finally { this.depth--; } }
  close() { this.db.close(); }
}
export class Tenant extends Sql {
  list(collection: string): Entry[] { return this.all<{ id: string; data: string; created_at: string; updated_at: string }>('SELECT * FROM records WHERE collection=? AND archived=0 ORDER BY created_at DESC', collection).map(x => ({ ...JSON.parse(x.data), id: x.id, created_at: x.created_at, updated_at: x.updated_at })); }
  entry(collection: string, id: string): Entry | undefined { const x = this.get<{ id: string; data: string; created_at: string; updated_at: string }>('SELECT * FROM records WHERE collection=? AND id=? AND archived=0', collection, id); return x ? { ...JSON.parse(x.data), id: x.id, created_at: x.created_at, updated_at: x.updated_at } : undefined; }
  insert(collection: string, data: Data, actor = 'system'): Entry {
    const id = randomUUID(), now = new Date().toISOString();
    this.run('INSERT INTO records(id,collection,data,created_at,updated_at) VALUES(?,?,?,?,?)', id, collection, JSON.stringify(data), now, now);
    this.audit(actor, 'create:' + collection, id); return { ...data, id, created_at: now, updated_at: now };
  }
  update(collection: string, id: string, data: Data, actor: string, reason = 'Atualização pela interface') {
    const before = this.entry(collection, id); assert(before, 404, 'Registro não encontrado.');
    this.run('INSERT INTO revisions VALUES(?,?,?,?,?,?)', randomUUID(), id, JSON.stringify(before), reason, actor, new Date().toISOString());
    const merged: Data = { ...before, ...data }; delete merged.id; delete merged.created_at; delete merged.updated_at;
    const now = new Date().toISOString(); this.run('UPDATE records SET data=?, updated_at=? WHERE id=? AND collection=?', JSON.stringify(merged), now, id, collection); this.audit(actor, 'update:' + collection, id);
    return this.entry(collection, id)!;
  }
  audit(actor: string, action: string, id: string | null = null) { this.run('INSERT INTO audit VALUES(?,?,?,?,?)', randomUUID(), actor, action, id, new Date().toISOString()); }
  setting<T>(key: string, fallback: T): T { const row = this.get<{ value: string }>('SELECT value FROM settings WHERE key=?', key); return row ? JSON.parse(row.value) as T : fallback; }
  set(key: string, value: unknown) { this.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value)); }
}
export class Store {
  platform: Sql; private tenants = new Map<string, Tenant>(); key: Buffer;
  directory: string; root: string; constructor(directory: string, root = resolve('.')) { this.directory = directory; this.root = root;
    mkdirSync(directory, { recursive: true }); mkdirSync(join(directory, 'clients'), { recursive: true });
    prepareUpgradeBackup(directory,root);
    const keyFile = join(directory, 'master.key'); if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32), { mode: 0o600 }); this.key = readFileSync(keyFile); assert(this.key.length === 32, 500, 'Chave local inválida.');
    this.platform = new Sql(join(directory, 'agency.sqlite'), join(root, 'db/platform'));
  }
  tenant(id: string) { assert(/^[a-f0-9-]{36}$/.test(id), 404, 'Ambiente inválido.'); assert(this.platform.get('SELECT id FROM workspaces WHERE id=?', id), 404, 'Ambiente não encontrado.'); let db = this.tenants.get(id); if (!db) { db = new Tenant(join(this.directory, 'clients', id + '.sqlite'), join(this.root, 'db/tenant')); this.tenants.set(id, db); } return db; }
  secret<T>(tenant: Tenant, key: string, fallback: T): T { const value = tenant.setting<string | null>(key, null); return value ? decrypt<T>(value, this.key) : fallback; }
  setSecret(tenant: Tenant, key: string, value: unknown) { tenant.set(key, encrypt(value, this.key)); }
  audit(session: Session, action: string, workspaceId: string | null = null, recordId: string | null = null) { this.platform.run('INSERT INTO audit VALUES(?,?,?,?,?,?,?)', randomUUID(), session.agency_id, workspaceId, session.actor_id, action, recordId, new Date().toISOString()); }
  authorize(session: Session, id: string): { workspace: Workspace; db: Tenant } {
    if(session.session_bound)assert(this.platform.get('SELECT token_hash FROM sessions WHERE token_hash=? AND expires_at>?',session.token_hash,Date.now()),403,'Sessão encerrada. Entre novamente.');
    const access=session.role==='agency'?this.platform.get<{status:string}>('SELECT status FROM actor_access WHERE actor_id=?',session.actor_id):session.workspace_id===id?this.tenant(id).get<{status:string}>('SELECT status FROM user_access WHERE user_id=?',session.actor_id):undefined; assert(access?.status!=='suspended',403,'Este acesso foi suspenso.');
    const workspace = this.platform.get<Workspace>('SELECT * FROM workspaces WHERE id=? AND agency_id=?', id, session.agency_id);
    assert(workspace && (session.role === 'agency' || session.workspace_id === id), 403, 'Você não tem acesso a este ambiente.');
    assert(workspace.status === 'active', 403, 'Este ambiente está pausado. Consulte sua agência.');
    assert(session.role !== 'agency' || workspace.management_allowed === 1, 403, 'O cliente desativou o gerenciamento pela agência.');
    const db=this.tenant(id);if(session.role==='agency'){const member=this.platform.get<{role:string;permissions:string}>('SELECT * FROM agency_members WHERE actor_id=?',session.actor_id);session.user_role=member?.role||'owner';session.permissions=member?JSON.parse(member.permissions):[];}else{const user=db.get<{role:string}>('SELECT role FROM users WHERE id=?',session.actor_id);assert(user,403,'Usuário indisponível.');session.user_role=user.role;const access=db.get<{permissions:string}>('SELECT permissions FROM user_access WHERE user_id=?',session.actor_id);session.permissions=access?JSON.parse(access.permissions):['crm.write','tasks.write','agenda.write','inbox.send','inbox.assign'];}
      return { workspace, db };
  }
  async createWorkspace(agencyId: string, name: string, slug: string, ownerEmail: string, ownerName: string, ownerPassword: string, segment = '', monthly = 0) {
    assert(!this.platform.get('SELECT id FROM workspaces WHERE slug=?', slug), 409, 'Esse identificador já está em uso.');
    const id = randomUUID(), ownerId = randomUUID(), encoded = await passwordHash(ownerPassword);
    this.platform.run('INSERT INTO workspaces VALUES(?,?,?,?,?,?,?,?,?)', id, agencyId, slug, name, segment, 'active', 1, monthly, new Date().toISOString());
    const db = this.tenant(id); db.run('INSERT INTO users VALUES(?,?,?,?,?)', ownerId, ownerName, ownerEmail, encoded, 'owner');
    db.set('store', { title: name, description: 'Conheça nossos produtos e fale com a nossa equipe.', accent: '#12382f', published: false });
    db.set('stages', ['Novo contato', 'Em atendimento', 'Proposta enviada', 'Aguardando pagamento', 'Concluído']);
    db.insert('knowledge', { title: 'Como usar o CRM', category: 'Sistema', content: 'Para cadastrar uma pessoa, abra Clientes e CRM e clique em Novo contato. No Funil de vendas, crie uma oportunidade e altere a etapa pelo seletor do cartão. Para criar um compromisso, abra Agenda. Para ensinar o assistente, abra Base de conhecimento e adicione um artigo. As informações pertencem somente a este ambiente.' });
    db.insert('agents', { name: 'Nexo', purpose: 'Assistente do sistema', instructions: 'Responda em português, cite as fontes da base e encaminhe dúvidas sem fonte para uma pessoa. Nunca invente preços ou prazos.', enabled: true });
    return this.platform.get<Workspace>('SELECT * FROM workspaces WHERE id=?', id)!;
  }
  async bootstrap() {
    if (this.platform.get('SELECT id FROM agencies LIMIT 1')) return;
    const agencyId = randomUUID(), agencyUserId = randomUUID(), agencyPassword = token().slice(0, 20);
    this.platform.run('INSERT INTO agencies VALUES(?,?)', agencyId, 'Nexo Agência');
    this.platform.run('INSERT INTO agency_users VALUES(?,?,?,?,?)', agencyUserId, agencyId, 'Administrador', 'agencia@nexo.local', await passwordHash(agencyPassword));
    const accounts = ['NexoCRM — acessos gerados somente neste computador', '', 'Agência: agencia@nexo.local', 'Senha: ' + agencyPassword, ''];
    writeFileSync(join(this.directory, 'ACESSOS-LOCAIS.txt'), accounts.join('\r\n') + '\r\nGuarde este arquivo em local privado. Não publique a pasta .data.\r\n', { mode: 0o600 });
  }
  close() { this.tenants.forEach(db => db.close()); this.platform.close(); }
}
