import {Store} from '../server/database.ts';
import {createBackup} from '../server/backups.ts';
import {assert} from '../server/security.ts';
import {resolve,join} from 'node:path';
import {mkdirSync,renameSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
let running=false;try{running=(await fetch('http://127.0.0.1:4317/api/health',{signal:AbortSignal.timeout(1500)})).ok;}catch{}
assert(!running,409,'Pare o NexoCRM antes de limpar os exemplos.');
const root=resolve('.'),directory=join(root,'.data'),store=new Store(directory,root),moved:string[]=[];
try{
 const candidates=store.platform.all<{id:string;slug:string;agency_id:string}>('SELECT id,slug,agency_id FROM workspaces WHERE slug IN (?,?)','aurora-moda','casa-flora');
 const ready=candidates.filter(w=>{
 const db=store.tenant(w.id),expected:Record<string,number>={contacts:2,products:2,orders:1,tasks:1,deals:2,conversations:1,knowledge:1,agents:1,appointments:0};
 return Object.entries(expected).every(([collection,count])=>db.list(collection).length===count)&&db.list('products').every(p=>String(p.sku).startsWith('DEMO-')&&p.description==='Produto fictício para demonstração.')&&db.list('contacts').every(p=>p.source==='Demonstração')&&db.list('messages').every(m=>db.list('conversations').some(c=>c.id===m.conversation_id))&&!store.secret(db,'wordpress_connection',null)&&!store.secret(db,'google_tokens',null)&&!store.secret(db,'ai',null)&&!store.secret(db,'original_connection',null);
 });
 assert(ready.length===candidates.length,409,'Um ambiente de exemplo foi alterado. Revise os dados antes de remover; nada foi apagado.');
 if(ready.length){const backup=createBackup(store);console.log('Backup de segurança verificado: '+backup.id);}
 store.platform.transaction(()=>{for(const w of ready){store.platform.run('DELETE FROM oauth_states WHERE workspace_id=?',w.id);store.platform.run('DELETE FROM sessions WHERE workspace_id=?',w.id);store.platform.run('DELETE FROM wordpress_bindings WHERE workspace_id=?',w.id);store.platform.run('DELETE FROM original_bindings WHERE workspace_id=?',w.id);store.platform.run('DELETE FROM workspaces WHERE id=?',w.id);store.platform.run('INSERT INTO audit VALUES(?,?,?,?,?,?,?)',crypto.randomUUID(),w.agency_id,w.id,'cleanup','example:removed',null,new Date().toISOString());moved.push(w.id);}});
 const file=join(directory,'ACESSOS-LOCAIS.txt');if(existsSync(file)&&moved.length){const old=readFileSync(file,'utf8'),first=old.indexOf('Cliente: ');if(first>=0)writeFileSync(file,old.slice(0,first)+'Cadastre os clientes reais pelo painel da agência.\r\nGuarde este arquivo em local privado.\r\n',{mode:0o600});}
}finally{store.close();}
const archive=resolve(directory,'retired-examples');mkdirSync(archive,{recursive:true});
for(const id of moved){for(const suffix of ['.sqlite','.sqlite-wal','.sqlite-shm']){const source=resolve(directory,'clients',id+suffix),target=resolve(archive,id+suffix);assert(source.startsWith(resolve(directory,'clients')+'/')||source.startsWith(resolve(directory,'clients')+'\\'),500,'Origem inválida.');assert(target.startsWith(archive+'/')||target.startsWith(archive+'\\'),500,'Destino inválido.');if(existsSync(source))renameSync(source,target);}}
console.log('Ambientes fictícios retirados da operação: '+moved.length+'. Histórico preservado em backup privado.');
