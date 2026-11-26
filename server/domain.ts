import { randomUUID } from 'node:crypto';
import { type Data, type Tenant, type Session } from './database.ts';
import { assert, textValue, cents, email } from './security.ts';
export const collections = ['contacts','deals','tasks','products','conversations','knowledge','agents','appointments'] as const;
export function canAdmin(session: Session) { assert(session.role === 'agency' && session.user_role !== 'staff' || session.role==='client' && session.user_role === 'owner', 403, 'Somente o dono do ambiente ou a agência autorizada pode fazer isso.'); }
function relation(db: Tenant, collection: string, value: unknown, required = false) { if (!value && !required) return ''; const id = textValue(value, 'Vínculo', 36); assert(db.entry(collection,id),422,'O registro vinculado não pertence a este ambiente.'); return id; }
function option(value: unknown, choices: string[], label: string) { const v = textValue(value,label,120); assert(choices.includes(v),422,label+' inválido.'); return v; }
export function validateRecord(collection: string, input: Data, db: Tenant): Data {
  const ownerId=typeof input.owner_id==='string'?input.owner_id:'';if(ownerId)assert(db.get('SELECT id FROM users WHERE id=?',ownerId),422,'Responsável não pertence à equipe deste ambiente.');
  const t = (key: string, max = 500, required = true) => textValue(input[key] ?? '', key, max, required);
  switch (collection) {
    case 'contacts': {
      if(input.next_contact_at)assert(Number.isFinite(Date.parse(String(input.next_contact_at))),422,'Próximo contato inválido.');
      const tags = input.tags ?? []; assert(Array.isArray(tags) && tags.length <= 20 && tags.every(x => typeof x === 'string' && x.length <= 80),422,'Etiquetas inválidas.');
      return { name:t('name',160), email:input.email ? email(input.email) : '', phone:t('phone',30,false), source:t('source',100,false), notes:t('notes',5000,false), tags,owner_id:ownerId,segment:t('segment',100,false),next_contact_at:t('next_contact_at',40,false) };
    }
    case 'deals': return { title:t('title',180), contact_id:relation(db,'contacts',input.contact_id), stage:option(input.stage,db.setting<string[]>('stages',[]),'Etapa'), value_cents:cents(input.value_cents ?? 0), owner:t('owner',160,false),owner_id:ownerId,lost_reason:t('lost_reason',1000,false) };
    case 'tasks': {
      const due=t('due',10,false); assert(!due || /^\d{4}-\d{2}-\d{2}$/.test(due) && !Number.isNaN(Date.parse(due)),422,'Data inválida.');
      return { title:t('title',180), description:t('description',4000,false), status:option(input.status ?? 'pending',['pending','done'],'Situação'), due, owner:t('owner',160,false),owner_id:ownerId,contact_id:relation(db,'contacts',input.contact_id) };
    }
    case 'products': { const color=t('color',7,false)||'#d8e7dc'; assert(/^#[0-9a-f]{6}$/i.test(color),422,'Cor inválida.'); return {name:t('name',180),description:t('description',5000,false),sku:t('sku',100,false),category:t('category',100,false),price_cents:cents(input.price_cents ?? 0),stock:cents(input.stock ?? 0,'Estoque'),color}; }
    case 'conversations': return { title:t('title',180), contact_id:relation(db,'contacts',input.contact_id), status:option(input.status ?? 'open',['open','closed'],'Situação'), channel:'local', preview:t('preview',500,false) };
    case 'knowledge': return { title:t('title',180), category:t('category',100,false)||'Geral', content:t('content',20000) };
    case 'agents': return { name:t('name',100), purpose:t('purpose',200), instructions:t('instructions',12000), enabled:input.enabled !== false };
    case 'appointments': {
      const start=t('start',40),end=t('end',40); assert(!Number.isNaN(Date.parse(start)) && !Number.isNaN(Date.parse(end)) && Date.parse(end)>Date.parse(start),422,'O término deve ser posterior ao início.');
      return { title:t('title',200),start:new Date(start).toISOString(),end:new Date(end).toISOString(),description:t('description',4000,false),contact_id:relation(db,'contacts',input.contact_id),status:option(input.status ?? 'scheduled',['scheduled','cancelled'],'Situação') };
    }
    default: assert(false,404,'Categoria não encontrada.');
  }
}
export function createOrder(db: Tenant, input: Data, actorId: string) {
  const contactId = relation(db,'contacts',input.contact_id,true), contact=db.entry('contacts',contactId)!;
  const items=input.items; assert(Array.isArray(items) && items.length>0 && items.length<=100,422,'Informe de 1 a 100 itens.');
  const grouped=new Map<string,number>();
  for (const item of items) { assert(item && typeof item==='object',422,'Item inválido.'); const row=item as Data; const id=textValue(row.product_id,'Produto',36); const quantity=cents(row.quantity,'Quantidade'); assert(quantity>0 && quantity<=100000,422,'Quantidade inválida.'); grouped.set(id,(grouped.get(id)||0)+quantity); }
  return db.transaction(()=> {
    const lines=[...grouped].map(([id,quantity])=>{const product=db.entry('products',id); assert(product,422,'Produto não encontrado.'); assert(Number(product.stock)>=quantity,409,'Estoque insuficiente para '+product.name+'.');return {product_id:id,name:String(product.name),quantity,unit_cents:Number(product.price_cents)};});
    const total=lines.reduce((sum,x)=>sum+x.quantity*x.unit_cents,0); cents(total);
    for (const item of lines) { const product=db.entry('products',item.product_id)!;db.update('products',product.id,{stock:Number(product.stock)-item.quantity},actorId,'Reserva de estoque por pedido'); }
    const order=db.insert('orders',{number:'PED-'+Date.now().toString(36).toUpperCase()+'-'+randomUUID().slice(0,4).toUpperCase(),contact_id:contactId,customer_name:contact.name,items:lines,total_cents:total,payment_status:'pending',fulfillment_status:'new',demo:true},actorId);
    db.insert('deals',{title:'Pedido '+order.number,contact_id:contactId,stage:'Aguardando pagamento',value_cents:total,owner:'',order_id:order.id},actorId);
    return order;
  });
}
export function updateOrder(db: Tenant,id: string,input: Data,actor: string) {
  const order=db.entry('orders',id);assert(order,404,'Pedido não encontrado.');
  const payment=option(input.payment_status ?? order.payment_status,['pending','paid_manual','cancelled'],'Pagamento');
  const fulfillment=option(input.fulfillment_status ?? order.fulfillment_status,['new','preparing','shipped','delivered','cancelled'],'Entrega');
  assert(fulfillment!=='cancelled' || payment==='cancelled',422,'Para cancelar a entrega, cancele o pedido pendente.');
  assert(order.payment_status!=='cancelled' || payment==='cancelled',409,'Um pedido cancelado não pode ser reaberto.');
  assert(payment!=='cancelled' || order.payment_status!=='paid_manual',409,'Registre o reembolso fora desta demonstração antes de cancelar um pedido marcado como pago.');
  return db.transaction(()=> {
    if(payment==='cancelled' && order.payment_status!=='cancelled') {
      for(const item of order.items as {product_id:string;quantity:number}[]) {const p=db.entry('products',item.product_id);if(p) db.update('products',p.id,{stock:Number(p.stock)+item.quantity},actor,'Liberação da reserva do pedido cancelado');}
    }
    const result=db.update('orders',id,{payment_status:payment,fulfillment_status:payment==='cancelled'?'cancelled':fulfillment},actor,'Atualização manual do pedido');
    for(const d of db.list('deals').filter(x=>x.order_id===id)) db.update('deals',d.id,{stage:payment==='paid_manual'?'Concluído':payment==='cancelled'?'Novo contato':'Aguardando pagamento'},actor,'Situação do pedido atualizada');
    return result;
  });
}
export function summary(db: Tenant) {
 const count=(collection:string,condition='1')=>db.get<{n:number}>('SELECT count(*) n FROM records WHERE collection=? AND archived=0 AND '+condition,collection)!.n;
 return {contacts:count('contacts'),open_deals:count('deals',"COALESCE(json_extract(data,'$.stage'),'')<>'Concluído'"),paid_cents:db.get<{n:number}>("SELECT COALESCE(sum(json_extract(data,'$.total_cents')),0) n FROM records WHERE collection='orders' AND archived=0 AND json_extract(data,'$.payment_status')='paid_manual'")!.n,paid_orders:count('orders',"json_extract(data,'$.payment_status')='paid_manual'"),pending_orders:count('orders',"json_extract(data,'$.payment_status')='pending'"),pending_tasks:count('tasks',"COALESCE(json_extract(data,'$.status'),'')<>'done'"),low_stock:count('products',"COALESCE(json_extract(data,'$.stock'),0)<=5"),conversations:count('conversations',"json_extract(data,'$.status')='open'")};
}
