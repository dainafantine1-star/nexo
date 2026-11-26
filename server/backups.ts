import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync, copyFileSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Store, Workspace } from './database.ts';
import { assert } from './security.ts';
type Manifest={version:number;id:string;created_at:string;files:{name:string;sha256:string;bytes:number}[]};
const digest=(file:string)=>createHash('sha256').update(readFileSync(file)).digest('hex');
const safeId=(id:string)=>assert(/^[a-f0-9-]{36}$/.test(id),422,'Identificador de backup inválido.');
export function backupStatus(directory:string) {
 const marker=join(directory,'backups','latest.json');
 if(!existsSync(marker))return {last_at:null,automatic:true};
 try{const data=JSON.parse(readFileSync(marker,'utf8')) as {created_at:string};return {last_at:data.created_at,automatic:true};}catch{return {last_at:null,automatic:true};}
}
export function createBackup(store:Store) {
 // Synchronous snapshots keep this process from handling writes between database copies.
 const id=randomUUID(),directory=join(store.directory,'backups'),staging=join(directory,'.partial-'+id),target=join(directory,id);
 mkdirSync(staging,{recursive:true});mkdirSync(join(staging,'clients'));
 const workspaces=store.platform.all<Workspace>('SELECT * FROM workspaces ORDER BY id');
 const files:{name:string;sha256:string;bytes:number}[]=[];
 const capture=(name:string)=>{const file=join(staging,name);files.push({name,sha256:digest(file),bytes:lstatSync(file).size});};
 store.platform.db.prepare('VACUUM INTO ?').run(join(staging,'agency.sqlite'));capture('agency.sqlite');
 for(const w of workspaces){const name='clients/'+w.id+'.sqlite';store.tenant(w.id).db.prepare('VACUUM INTO ?').run(join(staging,name));capture(name);}
 copyFileSync(join(store.directory,'master.key'),join(staging,'master.key'));capture('master.key');
 const manifest:Manifest={version:1,id,created_at:new Date().toISOString(),files};
 writeFileSync(join(staging,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
 renameSync(staging,target);verifyBackup(store.directory,id);
 writeFileSync(join(directory,'latest.json'),JSON.stringify({id,created_at:manifest.created_at}),{mode:0o600});
 return manifest;
}
export function verifyBackup(directory:string,id:string) {
 safeId(id);const base=join(directory,'backups',id);
 assert(!lstatSync(base).isSymbolicLink(),422,'Backup inválido.');
 const manifest=JSON.parse(readFileSync(join(base,'manifest.json'),'utf8')) as Manifest;
 assert(manifest.version===1&&manifest.id===id&&Array.isArray(manifest.files)&&manifest.files.length>=2,422,'Manifesto de backup inválido.');
 const names=new Set<string>();
 for(const file of manifest.files){
 const valid=file.name==='agency.sqlite'||file.name==='master.key'||new RegExp('^clients/[a-f0-9-]{36}[.]sqlite$').test(file.name);
 assert(valid&&!names.has(file.name),422,'Arquivo inesperado no backup.');names.add(file.name);
 const path=join(base,file.name);assert(!lstatSync(path).isSymbolicLink()&&lstatSync(path).size===file.bytes&&digest(path)===file.sha256,422,'A integridade do backup não confere.');
 if(file.name.endsWith('.sqlite')){const db=new DatabaseSync(path,{readOnly:true});try{const check=db.prepare('PRAGMA integrity_check').get() as {integrity_check:string};assert(check.integrity_check==='ok',422,'Banco de backup inconsistente.');}finally{db.close();}}
 }
 assert(names.has('agency.sqlite')&&names.has('master.key')&&lstatSync(join(base,'master.key')).size===32,422,'Backup incompleto.');
 const platform=new DatabaseSync(join(base,'agency.sqlite'),{readOnly:true});
 try{const clients=platform.prepare('SELECT id FROM workspaces').all() as {id:string}[];assert(clients.every(w=>names.has('clients/'+w.id+'.sqlite'))&&names.size===clients.length+2,422,'O backup não contém todos os bancos dos clientes.');}finally{platform.close();}
 return manifest;
}
export function restoreBackup(directory:string,id:string) {
 const manifest=verifyBackup(directory,id),target=join(directory,'restores',randomUUID());mkdirSync(join(target,'clients'),{recursive:true});
 for(const file of manifest.files)copyFileSync(join(directory,'backups',id,file.name),join(target,file.name));
 const platform=new DatabaseSync(join(target,'agency.sqlite'));try{platform.exec('DELETE FROM sessions; DELETE FROM oauth_states;');
 const has=(name:string)=>!!platform.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
 for(const name of ['platform_sessions','auth_tokens','whatsapp_bindings'])if(has(name))platform.exec('DELETE FROM '+name);
 if(has('platform_settings'))platform.exec("DELETE FROM platform_settings WHERE key LIKE 'secret:%'");
 if(has('support_grants'))platform.exec("UPDATE support_grants SET status='revoked',expires_at=0");}finally{platform.close();}
 for(const file of manifest.files.filter(f=>f.name.startsWith('clients/'))){const db=new DatabaseSync(join(target,file.name));try{db.prepare('DELETE FROM settings WHERE key IN (?,?,?,?,?,?)').run('google_tokens','google_credentials','ai','original_connection','wordpress_connection','whatsapp');
 const has=(name:string)=>!!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
 if(has('whatsapp_outbox'))db.exec("UPDATE whatsapp_outbox SET state='cancelled',reason='restore_requires_review' WHERE state IN ('queued','sending')");
 if(has('journeys'))db.exec('UPDATE journeys SET enabled=0');
 if(has('journey_jobs'))db.exec("UPDATE journey_jobs SET state='cancelled',reason='restore_requires_review' WHERE state IN ('scheduled','queued')");
 if(has('followups'))db.exec("UPDATE followups SET status='stopped',reason='restore_requires_review' WHERE status='scheduled'");
 if(has('ai_calls'))db.exec("UPDATE ai_calls SET state='unknown' WHERE state='pending'");
 if(has('ai_attendance_jobs'))db.exec("UPDATE ai_attendance_jobs SET state='cancelled' WHERE state IN ('pending','processing','queued')");}finally{db.close();}}
 writeFileSync(join(target,'RESTORE.json'),JSON.stringify({source:id,restored_at:new Date().toISOString(),integrations_disabled:true},null,2));
 return resolve(target);
}
export function maybeBackup(store:Store){const status=backupStatus(store.directory);if(!status.last_at||Date.now()-Date.parse(status.last_at)>86400000)return createBackup(store);return null;}

export function pruneBackups(directory:string,keep:number){assert(Number.isSafeInteger(keep)&&keep>=3&&keep<=3650,422,'Retenção local deve manter de 3 a 3650 cópias.');const base=resolve(directory,'backups'),marker=join(base,'latest.json'),latest=existsSync(marker)?JSON.parse(readFileSync(marker,'utf8')).id:null;const verified=readdirSync(base,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&/^[a-f0-9-]{36}$/.test(e.name)).flatMap(e=>{try{return[verifyBackup(directory,e.name)];}catch{return[];}}).sort((a,b)=>b.created_at.localeCompare(a.created_at)),deleted:string[]=[];for(const item of verified.slice(keep)){if(item.id===latest)continue;const target=resolve(base,item.id);assert(target.startsWith(base+sep),500,'Destino de retenção inválido.');assert(!lstatSync(target).isSymbolicLink(),422,'Cópia simbólica recusada.');rmSync(target,{recursive:true});deleted.push(item.id);}return{deleted,kept:verified.length-deleted.length};}
