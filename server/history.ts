import type{Tenant}from'./database.ts';import{assert}from'./security.ts';
const resources:Record<string,{table:string;order:string;search:string}>={
 journeys:{table:'journeys',order:'created_at DESC,id DESC',search:"name||' '||trigger_kind"},
 journey_jobs:{table:'journey_jobs',order:'created_at DESC,id DESC',search:"journey_id||' '||state||' '||reason"},
 followups:{table:'followups',order:'due_at DESC,id DESC',search:"title||' '||status"},
 activities:{table:'contact_activity',order:'created_at DESC,id DESC',search:"note||' '||kind"},
 audit:{table:'audit',order:'created_at DESC,id DESC',search:"action"},
 whatsapp_outbox:{table:'whatsapp_outbox',order:'created_at DESC,id DESC',search:"state||' '||reason||' '||conversation_id"}
};
export function history(db:Tenant,kind:string,params=new URLSearchParams()){
 const resource=resources[kind],page=Number(params.get('page')||1),q=String(params.get('q')||'').trim().toLowerCase(),size=50;
 assert(resource&&Number.isSafeInteger(page)&&page>=1&&page<=1000000&&q.length<=200,422,'Consulta de histórico inválida.');
 const where=q?' WHERE instr(lower('+resource.search+'),?)>0':'',args=q?[q]:[],total=db.get<{n:number}>('SELECT count(*) n FROM '+resource.table+where,...args)!.n;
 return{items:db.all('SELECT * FROM '+resource.table+where+' ORDER BY '+resource.order+' LIMIT ? OFFSET ?',...args,size,(page-1)*size),page,size,total,pages:Math.max(1,Math.ceil(total/size)),q};
}
