import {requirePermission} from './permissions.ts';
import { randomUUID } from 'node:crypto';
import type { Data, Tenant, Session, Entry } from './database.ts';
import { assert, textValue, hash } from './security.ts';
import { validateRecord } from './domain.ts';
export type Action = {id:string;actor_id:string;payload:string;status:string;expires_at:number;result:string|null};
export function propose(db:Tenant,session:Session,input:Data) {
 const collection=textValue(input.collection,'Categoria',40);
 requirePermission(session,db,collection==='tasks'?'tasks.write':collection==='appointments'?'agenda.write':'crm.write');assert(['tasks','appointments','contacts','deals'].includes(collection),422,'Esta ação não está disponível para o assistente.');
 const id=typeof input.record_id==='string'?input.record_id:'';
 const before=id?db.entry(collection,id):undefined;
 assert(!id||before,404,'Registro não encontrado.');
 assert(!before||before.origin!=='google',409,'Edite este compromisso no Google Agenda.');
 const data=input.data; assert(data&&typeof data==='object'&&!Array.isArray(data),422,'Informe os dados da proposta.');
 const clean=validateRecord(collection,{...before,...data as Data},db);
 const payload={collection,record_id:id,data:clean,before_hash:before?hash(JSON.stringify(before)):null};
 const actionId=randomUUID(),expires=Date.now()+600000;
 db.run('INSERT INTO assistant_actions VALUES(?,?,?,?,?,?,?)',actionId,session.actor_id,JSON.stringify(payload),'pending',new Date().toISOString(),expires,null);
 db.audit(session.actor_id,'assistant:proposed',actionId);
 return {id:actionId,...payload,status:'pending',expires_at:expires};
}
export function decide(db:Tenant,session:Session,id:string,approve:boolean) {
 return db.transaction(()=>{
 const action=db.get<Action>('SELECT * FROM assistant_actions WHERE id=? AND actor_id=?',id,session.actor_id);
 assert(action,404,'Proposta não encontrada para este usuário.');
 if(action.status==='approved') {assert(approve,409,'A proposta já foi aplicada.');return JSON.parse(action.result!);}
 assert(action.status==='pending',409,'Esta proposta já foi encerrada.');
 if(!approve){db.run('UPDATE assistant_actions SET status=? WHERE id=?','rejected',id);db.audit(session.actor_id,'assistant:rejected',id);return {status:'rejected'};}
 assert(action.expires_at>Date.now(),409,'Proposta expirada. Faça uma nova consulta.');
 const payload=JSON.parse(action.payload) as {collection:string;record_id:string;data:Data;before_hash:string|null};
 requirePermission(session,db,payload.collection==='tasks'?'tasks.write':payload.collection==='appointments'?'agenda.write':'crm.write');
 if(payload.record_id){const before=db.entry(payload.collection,payload.record_id);assert(before&&hash(JSON.stringify(before))===payload.before_hash,409,'O registro mudou. Revise uma nova proposta antes de confirmar.');}
 const clean=validateRecord(payload.collection,payload.data,db);
 if(payload.collection==='appointments') ensureAvailable(db,clean,payload.record_id);
 const record=payload.record_id?db.update(payload.collection,payload.record_id,clean,session.actor_id,'Proposta do assistente confirmada'):db.insert(payload.collection,clean,session.actor_id);
 const result={status:'approved',record};
 db.run('UPDATE assistant_actions SET status=?,result=? WHERE id=?','approved',JSON.stringify(result),id);
 if(payload.collection==='deals'&&record.stage==='Concluído'&&record.contact_id)activity(db,session.actor_id,String(record.contact_id),'won','Venda confirmada em proposta');
 db.audit(session.actor_id,'assistant:approved',id);return result;
 });
}
export function ensureAvailable(db:Tenant,event:Data,ignore='') {
 if(event.status==='cancelled')return;
 assert(!db.list('appointments').some(x=>x.id!==ignore&&x.status!=='cancelled'&&Date.parse(String(x.start))<Date.parse(String(event.end))&&Date.parse(String(x.end))>Date.parse(String(event.start))),409,'Este horário já está ocupado na agenda local. Escolha outro horário.');
}
export function scheduleFollowup(db:Tenant,session:Session,input:Data) {requirePermission(session,db,'tasks.write');
 const contact=textValue(input.contact_id,'Contato',36);assert(db.entry('contacts',contact),422,'Contato não encontrado neste ambiente.');
 const title=textValue(input.title,'Acompanhamento',180),due=textValue(input.due_at,'Quando',40);
 assert(Number.isFinite(Date.parse(due))&&Date.parse(due)>Date.now()&&Date.parse(due)<Date.now()+366*86400000,422,'Escolha uma data futura em até um ano.');
 const id=randomUUID();db.run('INSERT INTO followups VALUES(?,?,?,?,?,?,?,?,?)',id,contact,title,new Date(due).toISOString(),'scheduled',new Date().toISOString(),session.actor_id,'',null);db.audit(session.actor_id,'followup:scheduled',id);return {id};
}
export function activity(db:Tenant,actor:string,contact:string,kind:'reply'|'purchase'|'won',note:string) {
 assert(db.entry('contacts',contact),422,'Contato não encontrado neste ambiente.');
 return db.transaction(()=>{
 db.run('INSERT INTO contact_activity VALUES(?,?,?,?,?,?)',randomUUID(),contact,kind,note,actor,new Date().toISOString());
 const pending=db.all<{id:string;task_id:string|null}>('SELECT id,task_id FROM followups WHERE contact_id=? AND status IN (?,?)',contact,'scheduled','completed');
 for(const row of pending){
 db.run('UPDATE followups SET status=?,reason=? WHERE id=?','stopped',kind,row.id);
 const task=row.task_id?db.entry('tasks',row.task_id):undefined;
 if(task&&task.status!=='done')db.update('tasks',task.id,{status:'done',description:String(task.description||'')+'\nAcompanhamento encerrado: '+kind},actor,'Resposta, compra ou venda concluída');
 }
 db.audit(actor,'followup:stopped:'+kind,contact);return {stopped:pending.length};
 });
}
export function runFollowups(db:Tenant,now=new Date(),canRun?:(actor:string)=>boolean) {
 return db.transaction(()=>{
 const due=db.all<{id:string;contact_id:string;title:string;actor_id:string;created_at:string}>('SELECT * FROM followups WHERE status=? AND due_at<=? ORDER BY due_at LIMIT 100','scheduled',now.toISOString());
 let created=0;
 for(const item of due){
 if(canRun&&!canRun(item.actor_id)){db.run('UPDATE followups SET status=?,reason=? WHERE id=?','stopped','permission_revoked',item.id);db.audit('followup-worker','followup:permission-revoked',item.id);continue;}
 const contact=db.entry('contacts',item.contact_id);
 const converted=db.list('orders').some(x=>x.contact_id===item.contact_id&&x.payment_status==='paid_manual'&&x.updated_at>=item.created_at)||db.list('deals').some(x=>x.contact_id===item.contact_id&&x.stage==='Concluído'&&x.updated_at>=item.created_at);
 const replied=db.get('SELECT id FROM contact_activity WHERE contact_id=? AND created_at>=? LIMIT 1',item.contact_id,item.created_at);
 if(!contact||converted||replied){db.run('UPDATE followups SET status=?,reason=? WHERE id=?','stopped',!contact?'contact_archived':converted?'purchase_or_won':'reply',item.id);continue;}
 const task=db.insert('tasks',{title:item.title,description:'Acompanhar '+String(contact.name)+'. Nenhuma mensagem externa foi enviada.',status:'pending',due:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).format(now),owner:'',contact_id:item.contact_id,followup_id:item.id},'followup-worker');
 db.run('UPDATE followups SET status=?,task_id=? WHERE id=?','completed',task.id,item.id);db.audit('followup-worker','followup:task-created',item.id);created++;
 }
 return {created};
 });
}

function contextSelection(db:Tenant,kind:string,terms:string[],remote:boolean,low:boolean){
 const table=remote?'commerce_records':'records';
 const fields=['name','title','number','sku'];
 const combined=fields.map(f=>"COALESCE(json_extract(data,'$."+f+"'),'')").join("||' '||");
 const score=terms.slice(0,20).map(()=>"(CASE WHEN instr(lower("+combined+"),?)>0 THEN 1 ELSE 0 END)").join('+')||'0';
 let where=remote?'kind=?':'collection=? AND archived=0';
 if(low)where+=remote?" AND json_extract(data,'$.manage_stock')=1 AND CAST(json_extract(data,'$.stock_quantity') AS INTEGER)<=COALESCE(json_extract(data,'$.low_stock_amount'),5)":" AND CAST(json_extract(data,'$.stock') AS INTEGER)<=5";
 const total=db.get<{n:number}>('SELECT count(*) n FROM '+table+' WHERE '+where,kind)!.n;
 const items=db.all<{id?:string;data:string;created_at?:string;updated_at?:string}>('SELECT *,('+score+') context_score FROM '+table+' WHERE '+where+' ORDER BY context_score DESC,'+(remote?'remote_id DESC':'created_at DESC,id DESC')+' LIMIT 20',...terms.slice(0,20),kind).map(x=>({...JSON.parse(x.data),...(remote?{}:{id:x.id,created_at:x.created_at,updated_at:x.updated_at})}));
 return{total,items};
}

export function localContext(db:Tenant,question:string) {
 const q=question.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const groups: {name:string;collection:string;pattern:RegExp;fields:string[]}[]=[
 {name:'Produtos e estoque',collection:'products',pattern:/produt|estoque|preco|catalog/,fields:['name','sku','price_cents','stock','category']},
 {name:'Pedidos',collection:'orders',pattern:/pedido|compra|pagamento/,fields:['number','customer_name','total_cents','payment_status','fulfillment_status']},
 {name:'Contatos',collection:'contacts',pattern:/contato|cliente|pessoa/,fields:['name','email','phone','source']},
 {name:'Tarefas',collection:'tasks',pattern:/tarefa|pendencia|acompanhamento/,fields:['title','due','status','owner']},
 {name:'Agenda',collection:'appointments',pattern:/agenda|compromisso|reuniao|horario/,fields:['title','start','end','status']},
 {name:'Oportunidades',collection:'deals',pattern:/venda|funil|oportunidade/,fields:['title','stage','value_cents','owner']}
 ];
 const terms=q.match(/[a-z0-9]{3,}/g)||[];
 return groups.filter(g=>g.pattern.test(q)).map(g=>{
 const site=db.setting<{currency:string}|null>('wordpress_site',null),remoteSource=!!site&&['products','orders'].includes(g.collection),selection=contextSelection(db,g.collection,terms,remoteSource,g.collection==='products'&&/baixo|acabando|pouco/.test(q));let entries=selection.items;
 if(site&&['products','orders'].includes(g.collection)){const remote=selection.items;const money=(v:unknown,c=site.currency)=>v===null||v===undefined||v===''?'Preço não informado; consulte a variação':new Intl.NumberFormat('pt-BR',{style:'currency',currency:c}).format(Number(v));
 if(g.collection==='products'){g.fields=['name','sku','price','stock','category'];entries=remote.map(p=>({...p,id:String(p.id),created_at:'',updated_at:'',price:money(p.price),stock:p.manage_stock?p.stock_quantity:'Não controlado',category:(p.categories as {name:string}[]||[]).map(x=>x.name).join(', ')}));}
 else{g.fields=['number','customer_name','total','payment_status','fulfillment_status'];entries=remote.map(o=>{const billing=o.billing as Record<string,unknown>||{};return {...o,id:String(o.id),created_at:'',updated_at:'',customer_name:[billing.first_name,billing.last_name].filter(Boolean).join(' '),total:money(o.total,String(o.currency)),payment_status:o.date_paid||o.date_paid_gmt?'Pagamento registrado na loja':String(o.status),fulfillment_status:String(((o.meta_data as {key:string;value:{state?:string}}[]||[]).find(m=>m.key==='_nexo_fulfillment')?.value?.state)||'new')};});}}

 if(g.collection==='products'&&/baixo|acabando|pouco/.test(q)) entries=entries.filter(x=>Number(x.stock)<=5);
 const ranked=entries.map(x=>({x,score:terms.reduce((s,t)=>s+([x.name,x.title,x.number,x.sku].filter(Boolean).join(' ').toLowerCase().includes(t)?1:0),0)})).sort((a,b)=>b.score-a.score);
 return {title:g.name,total:selection.total,records:ranked.slice(0,20).map(({x})=>Object.fromEntries(['id',...g.fields].map(f=>[f,x[f]??''])))};
 });
}
export function renderContext(groups:ReturnType<typeof localContext>) {
 const labels:Record<string,string>={name:'Nome',sku:'Código',price_cents:'Preço',price:'Preço',total:'Total',stock:'Estoque',category:'Categoria',number:'Pedido',customer_name:'Cliente',total_cents:'Total',payment_status:'Pagamento',fulfillment_status:'Entrega',email:'E-mail',phone:'Telefone',source:'Origem',title:'Título',due:'Prazo',status:'Situação',owner:'Responsável',start:'Início',end:'Fim',stage:'Etapa',value_cents:'Valor'};
 const status:Record<string,string>={pending:'Pendente',paid_manual:'Pago manualmente',cancelled:'Cancelado',new:'Novo',preparing:'Em preparação',shipped:'Enviado',delivered:'Entregue',done:'Concluída',scheduled:'Agendado'};
 return groups.map(g=>g.title+' ('+g.total+' registros; até 20 exibidos):\n'+(g.records.map(row=>Object.entries(row).filter(([key,value])=>key!=='id'&&value!=='').map(([key,value])=>(labels[key]||key)+': '+(key.endsWith('_cents')?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value)/100):status[String(value)]||String(value))).join(' · ')).join('\n')||'Nenhum registro.')).join('\n\n');
}
