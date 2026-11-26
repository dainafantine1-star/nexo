import {restrictedFetch,validateDestination} from './outbound.ts';
import {randomUUID} from 'node:crypto';
import type {Store,Tenant,Session,Data,Entry} from './database.ts';
import {assert,textValue,hash,HttpError} from './security.ts';
import {validateRecord} from './domain.ts';
import {canAdmin} from './domain.ts';
type Config={url:string;token:string;organization_id:string};
type Link={original_id:string;record_id:string;remote_hash:string;local_hash:string};
export type OriginalOptions={fetcher?:typeof fetch};
const contactHash=(record:Entry)=>hash(JSON.stringify(Object.fromEntries(['name','email','phone','source','notes','tags'].map(key=>[key,record[key]??'']))));
export class OriginalConnector{
 store:Store;fetcher:typeof fetch;
 constructor(store:Store,options:OriginalOptions={}){this.store=store;this.fetcher=options.fetcher||restrictedFetch({allowLocal:process.env.NEXO_HOSTED!=='true'&&process.env.NEXO_ALLOW_LOCAL_CONNECTORS==='true'});}
 status(db:Tenant){const c=this.store.secret<Config|null>(db,'original_connection',null);return {configured:!!c,url:c?.url||'',organization_id:c?.organization_id||'',last_import:db.setting('original_last_import',null),has_more:db.setting('original_has_more',false),mode:'contacts-import-paginated'};}
 configure(db:Tenant,s:Session,id:string,input:Data){
 canAdmin(s);const raw=textValue(input.url,'Endereço do CRM original',300);let url:URL;try{url=new URL(raw);}catch{throw new HttpError(422,'Endereço do CRM original inválido.');}
 assert(!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname==='/'&&(url.protocol==='https:'||url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)),422,'Use o endereço principal HTTPS ou localhost do CRM.');
 validateDestination(url.origin,process.env.NEXO_HOSTED!=='true'&&process.env.NEXO_ALLOW_LOCAL_CONNECTORS==='true');
 const base=url.origin,secret=textValue(input.token,'Token de leitura',500),org=textValue(input.organization_id,'Organização do CRM original',36);
 assert(secret.startsWith('dsk_')&&new RegExp('^[a-f0-9-]{36}$').test(org),422,'Informe o token dsk_ e o identificador da organização.');
 const other=this.store.platform.get('SELECT workspace_id FROM original_bindings WHERE workspace_id<>? AND (base_url=? OR token_hash=?)',id,base,hash(secret));
 assert(!other,409,'Esta instalação ou token já está vinculado a outro cliente. Use uma instalação separada para preservar os bancos independentes.');
 const current=this.store.secret<Config|null>(db,'original_connection',null);
 assert(!current||current.url===base&&current.organization_id===org,409,'Uma conexão existente só permite renovar o token. Use outro ambiente para outra origem.');
 this.store.platform.run('INSERT INTO original_bindings VALUES(?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET token_hash=excluded.token_hash',id,base,hash(secret),org);
 this.store.setSecret(db,'original_connection',{url:base,token:secret,organization_id:org});db.set('original_url',base);db.audit(s.actor_id,'original:configured');return this.status(db);
 }
 async preview(db:Tenant,s:Session,id:string){
 canAdmin(s);this.store.authorize(s,id);const config=this.store.secret<Config|null>(db,'original_connection',null);assert(config,422,'Cadastre uma instalação DeskcommCRM e um token de leitura.');
 const response=await this.fetcher(config.url+'/api/v1/contacts?'+new URLSearchParams({limit:'100',order_by:'created_at',order_dir:'asc',...(db.setting<string>('original_cursor','')?{cursor:db.setting<string>('original_cursor','')}:{})}),{headers:{Authorization:'Bearer '+config.token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
 assert(response.ok,502,'O CRM original não respondeu à consulta. Confira o endereço, o token e a permissão mcp:read.');
 const raw=await response.text();assert(raw.length<=2000000,502,'Resposta do CRM original muito extensa.');const result=JSON.parse(raw) as {data?:Data[];meta?:{has_more?:boolean;cursor?:string}};
 assert(Array.isArray(result.data)&&result.data.length<=100,502,'Formato inesperado do CRM original.');
 const changes:{original_id:string;data:Data;record_id:string;before_hash:string|null;remote_hash:string}[]=[],conflicts:{name:string;reason:string}[]=[];
 for(const item of result.data){
 const originalId=textValue(item.id,'Contato original',36);assert(/^[a-f0-9-]{36}$/.test(originalId)&&item.organization_id===config.organization_id,403,'A resposta pertence a outra organização. Nenhum contato foi importado.');
 const data=validateRecord('contacts',{name:item.name||item.display_name||item.email||'Contato importado',email:item.email||'',phone:item.phone_number||'',source:'DeskcommCRM',notes:'Importado da instalação original. ID: '+originalId,tags:Array.isArray(item.tags)?item.tags:[]},db);
 const remote=hash(JSON.stringify(data)),link=db.get<Link>('SELECT * FROM original_contacts WHERE original_id=?',originalId),local=link?db.entry('contacts',link.record_id):undefined;
 if(link&&(!local||contactHash(local)!==link.local_hash)){conflicts.push({name:String(data.name),reason:'Contato alterado ou arquivado no NexoCRM. Mantido sem sobrescrever.'});continue;}
 if(link?.remote_hash===remote)continue;
 changes.push({original_id:originalId,data,record_id:local?.id||'',before_hash:local?hash(JSON.stringify(local)):null,remote_hash:remote});
 }
 this.store.authorize(s,id);assert(hash(JSON.stringify(config))===hash(JSON.stringify(this.store.secret(db,'original_connection',null))),409,'A conexão mudou durante a consulta.'); // Permission may have been revoked while the remote request was in flight.
 const previousCursor=db.setting<string>('original_cursor',''),nextCursor=result.meta?.has_more?textValue(result.meta.cursor,'Cursor de continuação',2000):'';assert(!result.meta?.has_more||nextCursor!==previousCursor,502,'O CRM não avançou a paginação.');
 const batch=randomUUID();db.run('INSERT INTO import_batches VALUES(?,?,?,?,?)',batch,s.actor_id,JSON.stringify(changes),Date.now()+600000,null);db.run('INSERT INTO import_batch_meta VALUES(?,?,?,?,?)',batch,previousCursor,nextCursor,result.meta?.has_more?1:0,hash(JSON.stringify(config)));db.audit(s.actor_id,'original:preview',batch);
 return {id:batch,changes:changes.map(x=>({name:x.data.name,operation:x.record_id?'update':'create'})),conflicts,has_more:result.meta?.has_more===true,notice:'Lote de até 100 contatos, com paginação e retomada após confirmação. Pedidos, conversas e agentes do original não são sincronizados.'};
 }
 apply(db:Tenant,s:Session,batchId:string){
 canAdmin(s);return db.transaction(()=>{
 const batch=db.get<{actor_id:string;payload:string;expires_at:number;result:string|null}>('SELECT * FROM import_batches WHERE id=? AND actor_id=?',batchId,s.actor_id);assert(batch,404,'Prévia não encontrada.');if(batch.result)return JSON.parse(batch.result) as Data;
 assert(batch.expires_at>Date.now(),409,'Esta prévia expirou. Consulte novamente.');
 const meta=db.get<{previous_cursor:string;next_cursor:string;has_more:number;connection_hash:string}>('SELECT * FROM import_batch_meta WHERE batch_id=?',batchId);assert(meta&&meta.connection_hash===hash(JSON.stringify(this.store.secret(db,'original_connection',null))),409,'A conexão mudou. Consulte outra prévia.');assert(db.setting('original_cursor','')===meta.previous_cursor,409,'Outro lote avançou a importação. Consulte novamente.');
 const changes=JSON.parse(batch.payload) as {original_id:string;data:Data;record_id:string;before_hash:string|null;remote_hash:string}[];
 for(const item of changes){const local=item.record_id?db.entry('contacts',item.record_id):undefined;assert(!item.record_id||local&&hash(JSON.stringify(local))===item.before_hash,409,'Um contato mudou após a prévia. Faça uma nova consulta.');assert(item.record_id||!db.get('SELECT original_id FROM original_contacts WHERE original_id=?',item.original_id),409,'Um contato já foi importado por outra prévia. Consulte novamente.');}
 for(const item of changes){const record=item.record_id?db.update('contacts',item.record_id,item.data,s.actor_id,'Importação do CRM original confirmada'):db.insert('contacts',item.data,s.actor_id);db.run('INSERT INTO original_contacts VALUES(?,?,?,?) ON CONFLICT(original_id) DO UPDATE SET remote_hash=excluded.remote_hash,local_hash=excluded.local_hash',item.original_id,record.id,item.remote_hash,contactHash(record));}
 const result={imported:changes.length,has_more:!!meta.has_more};db.run('UPDATE import_batches SET result=? WHERE id=?',JSON.stringify(result),batchId);db.set('original_last_import',new Date().toISOString());db.set('original_cursor',meta.next_cursor);db.set('original_has_more',!!meta.has_more);db.audit(s.actor_id,'original:imported',batchId);return result;
 });
 }
}
