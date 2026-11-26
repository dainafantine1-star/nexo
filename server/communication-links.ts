import type {Tenant,Data,Session} from './database.ts';
import {assert,textValue} from './security.ts';
import {canAdmin} from './domain.ts';

export function conversationIdentities(db:Tenant,id:string){
 const conversation=db.entry('conversations',id);
 assert(conversation?.channel==='whatsapp',404,'Conversa WhatsApp não encontrada.');
 return{conversation,identities:db.all('SELECT provider_key,phone,bsuid,contact_id FROM whatsapp_identities WHERE contact_id=?',String(conversation.contact_id))};
}
export function associateConversation(db:Tenant,s:Session,input:Data){
 canAdmin(s);
 const id=textValue(input.conversation_id,'Conversa',36),{conversation}=conversationIdentities(db,id),previous=String(conversation.contact_id),target=textValue(input.contact_id,'Contato',36),contact=db.entry('contacts',target),key=textValue(input.provider_key,'Identidade',150),identity=db.get<{contact_id:string}>('SELECT contact_id FROM whatsapp_identities WHERE provider_key=?',key),reason=textValue(input.reason,'Justificativa',500);
 assert(input.confirm===true&&contact&&identity?.contact_id===previous,409,'Confira a identidade e os contatos antes de confirmar.');
 assert(previous===target||db.get<{n:number}>('SELECT count(*) n FROM whatsapp_identities WHERE contact_id=?',previous)!.n===1,409,'O contato tem mais de uma identidade. Revise cada identidade antes de transferir o histórico.');
 assert(!db.get("SELECT id FROM whatsapp_outbox WHERE conversation_id=? AND state IN ('sending','uncertain')",id),409,'Há envio em andamento ou incerto. Confira o provedor antes de reassociar.');
 const order=input.order_id?Number(input.order_id):null;
 assert(!order||Number.isSafeInteger(order)&&db.get('SELECT order_id FROM commerce_links WHERE order_id=? AND contact_id=?',order,target),422,'O pedido deve pertencer ao contato escolhido.');
 db.transaction(()=>{
  if(previous!==target){
   db.run("UPDATE whatsapp_outbox SET state='cancelled',reason='identity_reassigned' WHERE contact_id=? AND state='queued'",previous);
   db.run("UPDATE journey_jobs SET state='cancelled',reason='identity_reassigned' WHERE contact_id=? AND state='scheduled'",previous);
   db.run('UPDATE whatsapp_identities SET contact_id=? WHERE provider_key=?',target,key);
   const optout=db.get<{opted_in:number}>('SELECT opted_in FROM communication_preferences WHERE contact_id=?',previous);
   if(optout?.opted_in===0)db.run("INSERT INTO communication_preferences VALUES(?,0,?,?) ON CONFLICT(contact_id) DO UPDATE SET opted_in=0,source=excluded.source,changed_at=excluded.changed_at",target,'Descadastro preservado ao revisar identidade',new Date().toISOString());
   // Historical revisions and outbox recipients remain unchanged. The conversation follows the reviewed person.
   db.audit(s.actor_id,'whatsapp:identity-reassigned:'+reason,previous);
   db.audit(s.actor_id,'whatsapp:identity-associated:'+reason,target);
  }
  db.update('conversations',id,{contact_id:target,title:contact.name,order_id:order,identity_review_reason:reason},s.actor_id,'Revisão explícita da identidade WhatsApp');
  db.audit(s.actor_id,'whatsapp:conversation-associated',id);
 });
 return{conversation_id:id,notice:'Atendimento associado. Cadastros e pedidos permanecem separados; envios antigos pendentes foram cancelados. Consentimento positivo precisa ser conferido no contato de destino.'};
}
