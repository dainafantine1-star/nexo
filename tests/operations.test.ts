import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createApplication} from '../server/server.ts';
import {Store,type Session,type Data} from '../server/database.ts';
import {passwordHash,hash} from '../server/security.ts';
import {propose,decide,scheduleFollowup,activity,runFollowups} from '../server/operations.ts';
import {configureBooking,availableSlots,book,bookingInfo,changeBooking} from '../server/bookings.ts';
import {createBackup,verifyBackup,restoreBackup} from '../server/backups.ts';
const root=resolve('.'),directory=mkdtempSync(join(tmpdir(),'nexo-operations-')),agency=randomUUID(),actor=randomUUID(),org=randomUUID(),remoteId=randomUUID();
let app:Awaited<ReturnType<typeof createApplication>>,first='',second='',base='',cookie='',csrf='',session:Session;
let remoteName='Contato original',remoteOrganization=org;
const remote:typeof fetch=async()=>Response.json({data:[{id:remoteId,organization_id:remoteOrganization,name:remoteName,email:'original@example.test',phone_number:'+5571999999999',tags:['Original']}],meta:{has_more:false}});
async function request(sub:string,method='GET',body?:Data,id=first){const r=await fetch(base+'/api/workspaces/'+id+'/'+sub,{method,headers:{Origin:base,Cookie:cookie,'X-CSRF-Token':csrf,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json() as Data};}
before(async()=>{
 app=await createApplication({root,directory,bootstrap:false,legacyLocalCommerce:true,original:{fetcher:remote}});
 app.store.platform.run('INSERT INTO agencies VALUES(?,?)',agency,'Testes');app.store.platform.run('INSERT INTO agency_users VALUES(?,?,?,?,?)',actor,agency,'Teste','admin@teste.local',await passwordHash('SenhaTeste_123456!'));
 first=(await app.store.createWorkspace(agency,'Primeiro','primeiro','primeiro@teste.local','Dono','SenhaTeste_123456!')).id;
 second=(await app.store.createWorkspace(agency,'Segundo','segundo','segundo@teste.local','Dono','SenhaTeste_123456!')).id;
 session={token_hash:'session',actor_id:actor,agency_id:agency,workspace_id:null,role:'agency',csrf:'',expires_at:Date.now()+600000,user_role:'owner'};
 await new Promise<void>(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+(app.server.address() as {port:number}).port;
 const r=await fetch(base+'/api/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({role:'agency',email:'admin@teste.local',password:'SenhaTeste_123456!'})});assert.equal(r.status,200);cookie=r.headers.get('set-cookie')!.split(';')[0];const me=await fetch(base+'/api/me',{headers:{Cookie:cookie}});csrf=String((await me.json() as Data).csrf);
});
after(async()=>{await new Promise<void>(r=>app.server.close(()=>r()));app.store.close();const path=resolve(directory);assert.ok(path.startsWith(resolve(tmpdir()))&&path.includes('nexo-operations-'));rmSync(path,{recursive:true});});
test('assistente consulta estoque do próprio cliente e não mistura os bancos',async()=>{
 app.store.tenant(first).insert('products',{name:'Produto exclusivo PRIMEIRO',price_cents:12990,stock:3});app.store.tenant(second).insert('products',{name:'SEGREDO SEGUNDO',price_cents:1,stock:9});
 const r=await request('assistant','POST',{question:'Quais produtos estão com estoque baixo?'});assert.equal(r.status,200);assert.match(String(r.data.answer),/PRIMEIRO/);assert.match(String(r.data.answer),/129,90/);assert.doesNotMatch(String(r.data.answer),/SEGREDO/);
});
test('chat prepara proposta sem gravar tarefa; confirmação é idempotente',async()=>{
 const db=app.store.tenant(first),before=db.list('tasks').length,r=await request('assistant','POST',{question:'crie tarefa: Ligar amanhã'});assert.equal(r.status,200);const p=r.data.proposal as Data;assert.ok(p.id);assert.equal(db.list('tasks').length,before);
 const wrong=await request('assistant/proposals/'+p.id,'POST',{approve:true},second);assert.equal(wrong.status,404);
 const accepted=await request('assistant/proposals/'+p.id,'POST',{approve:true});assert.equal(accepted.status,200);const twice=await request('assistant/proposals/'+p.id,'POST',{approve:true});assert.equal((twice.data.record as Data).id,(accepted.data.record as Data).id);assert.equal(db.list('tasks').length,before+1);
});
test('proposta recusa outro autor, expiração e alteração posterior',()=>{
 const db=app.store.tenant(first),t=db.insert('tasks',{title:'Antes',status:'pending',due:'',owner:'',description:''}),p=propose(db,session,{collection:'tasks',record_id:t.id,data:{title:'Depois'}});
 assert.throws(()=>decide(db,{...session,actor_id:randomUUID()},p.id,true),/não encontrada/);
 db.update('tasks',t.id,{title:'Edição humana'},actor);assert.throws(()=>decide(db,session,p.id,true),/mudou/);
 const expired=propose(db,session,{collection:'tasks',data:{title:'Expirada'}});db.run('UPDATE assistant_actions SET expires_at=? WHERE id=?',0,expired.id);assert.throws(()=>decide(db,session,expired.id,true),/expirada/);
 const rejected=propose(db,session,{collection:'tasks',data:{title:'Descartada'}});decide(db,session,rejected.id,false);assert.throws(()=>decide(db,session,rejected.id,true),/encerrada/);
});
test('agência perde acesso à confirmação após o cliente revogar gerenciamento',async()=>{
 const p=await request('assistant/proposals','POST',{collection:'tasks',data:{title:'Não gravar'}});const id=String((p.data.proposal as Data).id);app.store.platform.run('UPDATE workspaces SET management_allowed=0 WHERE id=?',first);
 assert.equal((await request('assistant/proposals/'+id,'POST',{approve:true})).status,403);app.store.platform.run('UPDATE workspaces SET management_allowed=1 WHERE id=?',first);
});
test('acompanhamento gera uma tarefa uma única vez mesmo com reinício',()=>{
 const db=app.store.tenant(first),contact=db.insert('contacts',{name:'Acompanhar'}),f=scheduleFollowup(db,session,{contact_id:contact.id,title:'Retornar',due_at:new Date(Date.now()+10000).toISOString()});db.run('UPDATE followups SET due_at=? WHERE id=?',new Date(Date.now()-1000).toISOString(),f.id);
 assert.equal(runFollowups(db).created,1);assert.equal(runFollowups(db).created,0);assert.equal(db.list('tasks').filter(x=>x.followup_id===f.id).length,1);
});
test('resposta encerra acompanhamento pendente e tarefa já criada',()=>{
 const db=app.store.tenant(first),c=db.insert('contacts',{name:'Respondeu'}),a=scheduleFollowup(db,session,{contact_id:c.id,title:'Retomar A',due_at:new Date(Date.now()+10000).toISOString()});db.run('UPDATE followups SET due_at=? WHERE id=?',new Date(0).toISOString(),a.id);runFollowups(db);
 const b=scheduleFollowup(db,session,{contact_id:c.id,title:'Retomar B',due_at:new Date(Date.now()+10000).toISOString()});activity(db,actor,c.id,'reply','Resposta recebida pelo telefone');assert.equal(db.get<{status:string}>('SELECT status FROM followups WHERE id=?',b.id)!.status,'stopped');assert.equal(db.list('tasks').find(x=>x.followup_id===a.id)!.status,'done');assert.equal(runFollowups(db,new Date(Date.now()+20000)).created,0);
});
test('compra paga interrompe acompanhamento pelo fluxo real da API',async()=>{
 const db=app.store.tenant(first),c=db.insert('contacts',{name:'Comprador'}),product=db.list('products')[0],f=scheduleFollowup(db,session,{contact_id:c.id,title:'Não cobrar novamente',due_at:new Date(Date.now()+20000).toISOString()});
 const created=await fetch(base+'/api/workspaces/'+first+'/orders',{method:'POST',headers:{Origin:base,Cookie:cookie,'X-CSRF-Token':csrf,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({contact_id:c.id,items:[{product_id:product.id,quantity:1}]})});const order=(await created.json() as {record:Data}).record;
 assert.equal((await request('orders/'+order.id,'PATCH',{payment_status:'paid_manual'})).status,200);assert.equal(db.get<{status:string}>('SELECT status FROM followups WHERE id=?',f.id)!.status,'stopped');
});
test('reserva pública não expõe contatos e impede dois pedidos para o mesmo horário',async()=>{
 const db=app.store.tenant(second);configureBooking(db,{enabled:true,title:'Atendimento',duration:30,start_hour:9,end_hour:17,weekdays:[0,1,2,3,4,5,6]},actor);
 const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10),slots=await availableSlots(db,app.google,date);assert.ok(slots.length);
 const results=await Promise.allSettled([1,2].map(()=>book(db,app.google,{name:'Reserva',email:'reserva@example.test',start:slots[0].start})));assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.filter(x=>x.status==='rejected').length,1);
 const reserved=results.find(x=>x.status==='fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<typeof book>>>;const info=bookingInfo(db,reserved.value.token);assert.equal(info.appointment.start,slots[0].start);assert.throws(()=>bookingInfo(app.store.tenant(first),reserved.value.token),/não encontrada/);
 const result=await fetch(base+'/api/booking/segundo?date='+date),publicData=await result.json();assert.equal(result.status,200);assert.doesNotMatch(JSON.stringify(publicData),/reserva@example|token_hash|contact_id/);
 await changeBooking(db,app.google,{token:reserved.value.token,start:slots[1].start});assert.equal(bookingInfo(db,reserved.value.token).appointment.start,slots[1].start);await changeBooking(db,app.google,{token:reserved.value.token,cancel:true});assert.equal(bookingInfo(db,reserved.value.token).appointment.status,'cancelled');
});
test('agenda manual bloqueia conflito e liberta horário cancelado',async()=>{
 const payload={title:'Conflito teste',start:new Date(Date.now()+5*86400000).toISOString(),end:new Date(Date.now()+5*86400000+1800000).toISOString()};const a=await request('appointments','POST',payload);assert.equal(a.status,201);assert.equal((await request('appointments','POST',payload)).status,409);await request('appointments/'+(a.data.record as Data).id,'PATCH',{status:'cancelled'});assert.equal((await request('appointments','POST',payload)).status,201);
});
test('conector protege a origem, exige confirmação e preserva alterações locais',async()=>{
 const db=app.store.tenant(first);app.original.configure(db,session,first,{url:'https://original.example.test',organization_id:org,token:'dsk_fake_only_test'});
 assert.throws(()=>app.original.configure(app.store.tenant(second),session,second,{url:'https://original.example.test',organization_id:org,token:'dsk_other_only_test'}),/outro cliente/);
 const preview=await app.original.preview(db,session,first);assert.equal(preview.changes.length,1);assert.equal(db.list('contacts').filter(x=>x.email==='original@example.test').length,0);assert.equal(app.original.apply(db,session,preview.id).imported,1);assert.equal(app.original.apply(db,session,preview.id).imported,1);
 const contact=db.list('contacts').find(x=>x.email==='original@example.test')!;remoteName='Alterado no original';const update=await app.original.preview(db,session,first);assert.equal(update.changes.length,1);app.original.apply(db,session,update.id);assert.equal(db.entry('contacts',contact.id)!.name,'Alterado no original');
 db.update('contacts',contact.id,{notes:'Observação humana que deve ficar'},actor);remoteName='Outra mudança remota';const conflict=await app.original.preview(db,session,first);assert.equal(conflict.conflicts.length,1);assert.equal(conflict.changes.length,0);assert.equal(db.entry('contacts',contact.id)!.notes,'Observação humana que deve ficar');
 remoteOrganization=randomUUID();await assert.rejects(()=>app.original.preview(db,session,first),/outra organização/);remoteOrganization=org;
 const exportData=JSON.stringify((await request('state')).data);assert.doesNotMatch(exportData,/dsk_fake_only_test/);
});
test('backup íntegro restaura bancos isolados sem sobrescrever instalação ativa',()=>{
 const db=app.store.tenant(first),c=db.insert('contacts',{name:'Antes do backup'});app.store.setSecret(db,'ai',{key:'private-test-key',model:'test/model'});
 const backup=createBackup(app.store);assert.equal(verifyBackup(directory,backup.id).files.length,4);db.update('contacts',c.id,{name:'Depois do backup'},actor);
 const target=restoreBackup(directory,backup.id),restored=new Store(target,root);try{assert.equal(restored.tenant(first).entry('contacts',c.id)!.name,'Antes do backup');assert.equal(db.entry('contacts',c.id)!.name,'Depois do backup');assert.equal(restored.platform.all('SELECT * FROM sessions').length,0);assert.equal(restored.secret(restored.tenant(first),'ai',null),null);assert.equal(restored.secret(restored.tenant(first),'original_connection',null),null);}finally{restored.close();}
 const keyFile=join(directory,'backups',backup.id,'master.key'),original=readFileSync(keyFile);writeFileSync(keyFile,Buffer.alloc(32));assert.throws(()=>verifyBackup(directory,backup.id),/integridade/);writeFileSync(keyFile,original);
});

test('rotina suspende tarefa da agência quando autorização é retirada',()=>{
 const db=app.store.tenant(first),c=db.insert('contacts',{name:'Sem gerenciamento'}),f=scheduleFollowup(db,session,{contact_id:c.id,title:'Não executar sem consentimento',due_at:new Date(Date.now()+10000).toISOString()});db.run('UPDATE followups SET due_at=? WHERE id=?',new Date(0).toISOString(),f.id);assert.equal(runFollowups(db,new Date(),()=>false).created,0);assert.equal(db.get<{reason:string}>('SELECT reason FROM followups WHERE id=?',f.id)!.reason,'permission_revoked');assert.equal(db.list('tasks').filter(x=>x.followup_id===f.id).length,0);
});
test('link privado ainda permite cancelamento após despublicar a agenda',async()=>{
 const db=app.store.tenant(second),config=db.setting<Data>('booking',{}),date=new Date(Date.now()+4*86400000).toISOString().slice(0,10),slots=await availableSlots(db,app.google,date),reservation=await book(db,app.google,{name:'Reserva que continua válida',email:'outra@example.test',start:slots[0].start});db.set('booking',{...config,enabled:false});
 assert.equal((await fetch(base+'/api/booking/segundo')).status,404);const manage=await fetch(base+'/api/booking/segundo/manage?token='+reservation.token);assert.equal(manage.status,200);
 const cancel=await fetch(base+'/api/booking/segundo/manage',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({token:reservation.token,cancel:true})});assert.equal(cancel.status,200);assert.equal(bookingInfo(db,reservation.token).appointment.status,'cancelled');db.set('booking',config);
});
test('disponibilidade considera eventos externos do Google e falha fechada se o provedor falhar',async()=>{
 const db=app.store.tenant(second),date=new Date(Date.now()+6*86400000).toISOString().slice(0,10),before=await availableSlots(db,app.google,date),saved=app.google.fetcher;
 app.store.setSecret(db,'google_tokens',{access_token:'test-google-booking',expires_at:Date.now()+3600000});
 app.google.fetcher=async()=>Response.json({items:[{id:'google-busy',start:{dateTime:before[0].start},end:{dateTime:before[0].end}}]});
 try{const after=await availableSlots(db,app.google,date);assert.ok(!after.some(s=>s.start===before[0].start));app.google.fetcher=async()=>Response.json({error:'offline'},{status:503});await assert.rejects(()=>availableSlots(db,app.google,date),/confirmar a disponibilidade/);}finally{app.google.fetcher=saved;db.set('google_tokens',null);}
});
