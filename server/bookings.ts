import {randomUUID} from 'node:crypto';
import type {Data,Tenant} from './database.ts';
import {assert,textValue,email,token,hash} from './security.ts';
import {ensureAvailable} from './operations.ts';
import type {GoogleCalendar} from './google.ts';
export type BookingSettings={enabled:boolean;title:string;duration:number;start_hour:number;end_hour:number;weekdays:number[]};
export const defaults:BookingSettings={enabled:false,title:'Conversa com nossa equipe',duration:30,start_hour:9,end_hour:17,weekdays:[1,2,3,4,5]};
export function configureBooking(db:Tenant,input:Data,actor:string){
 assert(typeof input.enabled==='boolean',422,'Informe a publicação da agenda.');
 const title=textValue(input.title,'Nome do serviço',160),duration=Number(input.duration),start_hour=Number(input.start_hour),end_hour=Number(input.end_hour);
 assert([15,30,45,60,90,120].includes(duration)&&Number.isInteger(start_hour)&&Number.isInteger(end_hour)&&start_hour>=0&&end_hour<=24&&end_hour>start_hour&&duration<=(end_hour-start_hour)*60,422,'Horário de atendimento inválido.');
 assert(Array.isArray(input.weekdays)&&input.weekdays.length>0&&input.weekdays.length<=7&&input.weekdays.every(x=>Number.isInteger(x)&&Number(x)>=0&&Number(x)<=6),422,'Escolha os dias da semana.');
 const settings={enabled:input.enabled,title,duration,start_hour,end_hour,weekdays:[...new Set(input.weekdays)]};db.set('booking',settings);db.audit(actor,'booking:configured');return settings;
}
function bounds(db:Tenant,date:string){
 assert(new RegExp('^[0-9]{4}-[0-9]{2}-[0-9]{2}$').test(date),422,'Data inválida.');
 const day=new Date(date+'T12:00:00-03:00');assert(Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===date,422,'Data inválida.');
 assert(day.getTime()>Date.now()-86400000&&day.getTime()<Date.now()+91*86400000,422,'Escolha uma data nos próximos 90 dias.');
 const config=db.setting<BookingSettings>('booking',defaults);assert(config.enabled,404,'Esta agenda não está publicada.');
 return {config,weekday:day.getUTCDay(),min:new Date(date+'T00:00:00-03:00').toISOString(),max:new Date(new Date(date+'T00:00:00-03:00').getTime()+86400000).toISOString()};
}
async function remoteBusy(db:Tenant,google:GoogleCalendar,min:string,max:string,ignore=''){
 const busy:{start:number;end:number}[]=[];if(!google.status(db).connected)return busy;
 let page='';for(let round=0;round<20;round++){
 const query=new URLSearchParams({timeMin:min,timeMax:max,singleEvents:'true',maxResults:'250',...(page?{pageToken:page}:{})});
 const response=await google.request(db,'calendars/'+encodeURIComponent(db.setting<string>('google_calendar','primary'))+'/events?'+query);
 assert(response.ok,502,'Não foi possível confirmar a disponibilidade no Google. Tente novamente.');
 const data=await response.json() as {items?:{id:string;status?:string;transparency?:string;start?:{date?:string;dateTime?:string};end?:{date?:string;dateTime?:string}}[];nextPageToken?:string};
 for(const event of data.items||[]){if(event.status==='cancelled'||event.transparency==='transparent'||ignore&&event.id===ignore)continue;const start=event.start?.dateTime||(event.start?.date?event.start.date+'T00:00:00-03:00':''),end=event.end?.dateTime||(event.end?.date?event.end.date+'T00:00:00-03:00':'');if(start&&end)busy.push({start:Date.parse(start),end:Date.parse(end)});}
 page=data.nextPageToken||'';if(!page)return busy;
 }assert(false,503,'A agenda está muito extensa para conferir agora. Consulte a equipe.');
}
export async function availableSlots(db:Tenant,google:GoogleCalendar,date:string,ignore=''){
 const {config,weekday,min,max}=bounds(db,date);if(!config.weekdays.includes(weekday))return [];
 const current=ignore?db.entry('appointments',ignore):undefined;
 const busy=await remoteBusy(db,google,min,max,String(current?.google_id||''));
 for(const event of db.list('appointments'))if(event.id!==ignore&&event.status!=='cancelled')busy.push({start:Date.parse(String(event.start)),end:Date.parse(String(event.end))});
 const base=Date.parse(date+'T00:00:00-03:00'),slots:{start:string;end:string}[]=[];
 for(let minutes=config.start_hour*60;minutes+config.duration<=config.end_hour*60;minutes+=config.duration){const start=base+minutes*60000,end=start+config.duration*60000;if(start<Date.now()+3600000||busy.some(x=>x.start<end&&x.end>start))continue;slots.push({start:new Date(start).toISOString(),end:new Date(end).toISOString()});}
 return slots;
}
function localDay(start:string){return new Date(Date.parse(start)-3*3600000).toISOString().slice(0,10);}
export async function book(db:Tenant,google:GoogleCalendar,input:Data){
 const name=textValue(input.name,'Nome',160),address=email(input.email),start=textValue(input.start,'Horário',40);assert(Number.isFinite(Date.parse(start)),422,'Horário inválido.');
 const slots=await availableSlots(db,google,localDay(start)),slot=slots.find(x=>x.start===start);assert(slot,409,'Este horário não está mais disponível. Escolha outro.');
 return db.transaction(()=>{
 const settings=db.setting<BookingSettings>('booking',defaults);assert(settings.enabled,404,'Agenda desativada.');
 ensureAvailable(db,{...slot,status:'scheduled'});
 // Public booking never attaches to a private CRM contact just by knowing their email.
 const contact=db.insert('contacts',{name,email:address,phone:'',source:'Agendamento público',tags:['Agenda'],notes:''},'public-booking');
 const appointment=db.insert('appointments',{title:settings.title+' · '+name,...slot,description:'Reserva pelo formulário público.',contact_id:contact.id,status:'scheduled',origin:'booking'},'public-booking');
 const secret=token(),id=randomUUID();db.run('INSERT INTO booking_links VALUES(?,?,?,?)',id,appointment.id,hash(secret),new Date().toISOString());
 return {id,token:secret,appointment:{title:appointment.title,start:appointment.start,end:appointment.end,status:appointment.status},google_sync_pending:google.status(db).connected};
 });
}
export function bookingInfo(db:Tenant,secret:string){
 assert(secret.length>=32&&secret.length<=100,404,'Reserva não encontrada.');
 const link=db.get<{id:string;appointment_id:string}>('SELECT * FROM booking_links WHERE token_hash=?',hash(secret));assert(link,404,'Reserva não encontrada.');
 const appointment=db.entry('appointments',link.appointment_id);assert(appointment,404,'Reserva não encontrada.');return {link,appointment};
}
export async function changeBooking(db:Tenant,google:GoogleCalendar,input:Data){
 const secret=textValue(input.token,'Acesso à reserva',100),{appointment}=bookingInfo(db,secret);
 assert(appointment.status!=='cancelled',409,'Esta reserva já foi cancelada.');
 assert(Date.parse(String(appointment.start))>Date.now(),409,'Este compromisso já começou. Consulte a equipe.');
 if(input.cancel===true){db.update('appointments',appointment.id,{status:'cancelled'},'public-booking','Cancelado pelo titular do link da reserva');return {status:'cancelled'};}
 const start=textValue(input.start,'Novo horário',40);assert(Number.isFinite(Date.parse(start)),422,'Horário inválido.');
 const slots=await availableSlots(db,google,localDay(start),appointment.id),slot=slots.find(x=>x.start===start);assert(slot,409,'Este horário não está disponível.');
 return db.transaction(()=>{const latest=db.entry('appointments',appointment.id);assert(latest&&latest.status!=='cancelled'&&latest.updated_at===appointment.updated_at,409,'Esta reserva mudou. Atualize a página.');ensureAvailable(db,slot,appointment.id);return db.update('appointments',appointment.id,slot,'public-booking','Reagendado pelo titular do link da reserva');});
}
