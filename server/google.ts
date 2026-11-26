import {randomUUID} from 'node:crypto';
import type { Store,Tenant,Session,Data } from './database.ts';
import { assert,hash,token,HttpError } from './security.ts';
type Credential={client_id:string;client_secret:string};
type Tokens={access_token:string;refresh_token?:string;expires_at:number};
type Calendar={id:string;summary:string;accessRole:string};
export type GoogleOptions={fetcher?:typeof fetch};
export class GoogleCalendar {
  store: Store; fetcher: typeof fetch; locks=new Set<string>();
  constructor(store:Store,options:GoogleOptions={}) {this.store=store;this.fetcher=options.fetcher||fetch;}
  guard(session:Session,id:string,version:string){const {db}=this.store.authorize(session,id);assert(db.setting('google_epoch','legacy')===version,409,'A conexão Google mudou durante a operação.');return db;}
  status(db:Tenant) {return {configured:!!this.store.secret<Credential|null>(db,'google_credentials',null),connected:!!this.store.secret<Tokens|null>(db,'google_tokens',null),calendar:db.setting('google_calendar','primary'),last_sync:db.setting('google_last_sync',null),uncertain:db.setting('google_uncertain',null)};}
  connect(session:Session,workspaceId:string,baseUrl:string) {
    const {db}=this.store.authorize(session,workspaceId),credential=this.store.secret<Credential|null>(db,'google_credentials',null);assert(credential,422,'Cadastre o Client ID e o Client Secret do Google antes de conectar.');
    const state=token(),verifier=token();this.store.platform.run('DELETE FROM oauth_states WHERE expires_at<?',Date.now());
    this.store.platform.run('INSERT INTO oauth_states VALUES(?,?,?,?,?)',hash(state),session.token_hash,workspaceId,verifier,Date.now()+600000);
    this.store.platform.run('INSERT INTO oauth_versions VALUES(?,?)',hash(state),db.setting('google_epoch','legacy'));
    const challenge=Buffer.from(hash(verifier),'hex').toString('base64url');
    return 'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:credential.client_id,redirect_uri:baseUrl+'/api/google/callback',response_type:'code',scope:'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly',access_type:'offline',prompt:'consent',state,code_challenge:challenge,code_challenge_method:'S256'});
  }
  async callback(session:Session,params:URLSearchParams,baseUrl:string) {
    const state=params.get('state')||'',row=this.store.platform.get<{session_hash:string;workspace_id:string;verifier:string;expires_at:number}>('SELECT * FROM oauth_states WHERE state_hash=?',hash(state));
    assert(row && row.expires_at>Date.now() && row.session_hash===session.token_hash,400,'O vínculo com o Google expirou ou já foi usado. Inicie a conexão novamente.');
    const version=this.store.platform.get<{version:string}>('SELECT version FROM oauth_versions WHERE state_hash=?',hash(state))?.version||'legacy';this.guard(session,row.workspace_id,version);
    this.store.platform.run('DELETE FROM oauth_states WHERE state_hash=?',hash(state));
    assert(!params.get('error'),400,'A autorização do Google foi cancelada.');assert(params.get('code'),400,'Código de autorização ausente.');
    const {db}=this.store.authorize(session,row.workspace_id),credential=this.store.secret<Credential|null>(db,'google_credentials',null);assert(credential,422,'Credenciais do Google ausentes.');
    const response=await this.fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:params.get('code')!,client_id:credential.client_id,client_secret:credential.client_secret,redirect_uri:baseUrl+'/api/google/callback',grant_type:'authorization_code',code_verifier:row.verifier}),signal:AbortSignal.timeout(20000)});
    assert(response.ok,502,'Não foi possível concluir a autorização. Verifique a configuração no Google Cloud.');
    const result=await response.json() as {access_token?:string;refresh_token?:string;expires_in?:number;scope?:string};
    assert(result.access_token && result.scope?.split(' ').includes('https://www.googleapis.com/auth/calendar.events'),422,'Autorize o acesso aos eventos do Google Agenda para concluir.');
    this.guard(session,row.workspace_id,version);db.set('google_epoch',randomUUID());
    const old=this.store.secret<Tokens|null>(db,'google_tokens',null);this.store.setSecret(db,'google_tokens',{access_token:result.access_token,refresh_token:result.refresh_token||old?.refresh_token,expires_at:Date.now()+(result.expires_in||3600)*1000});
    db.audit(session.actor_id,'google:connected');return row.workspace_id;
  }
  async access(db:Tenant,guard:()=>void=()=>{}) {
    const tokens=this.store.secret<Tokens|null>(db,'google_tokens',null);assert(tokens,422,'Conecte sua conta Google em Integrações.');
    if(tokens.expires_at>Date.now()+60000)return tokens.access_token;
    const credential=this.store.secret<Credential|null>(db,'google_credentials',null);assert(credential && tokens.refresh_token,422,'Conecte sua conta Google novamente.');
    guard();const response=await this.fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:credential.client_id,client_secret:credential.client_secret,refresh_token:tokens.refresh_token,grant_type:'refresh_token'}),signal:AbortSignal.timeout(20000)});
    guard();if(!response.ok) { if(response.status===400) db.set('google_tokens',null);throw new HttpError(502,'Não foi possível renovar o acesso ao Google. Reconecte a conta.'); }
    const result=await response.json() as {access_token:string;expires_in?:number};assert(result.access_token,502,'Resposta de renovação inválida.');guard();this.store.setSecret(db,'google_tokens',{...tokens,access_token:result.access_token,expires_at:Date.now()+(result.expires_in||3600)*1000});return result.access_token;
  }
  async request(db:Tenant,path:string,method='GET',body?:unknown,guard:()=>void=()=>{}) {
    guard();const access=await this.access(db,guard);guard();const epoch=db.setting('google_epoch','legacy'),payload=body as Data|undefined,uncertain=()=>{if(method!=='GET')db.set('google_uncertain',{path,method,remote_id:payload?.id,local_id:((payload?.extendedProperties as Data)?.private as Data)?.nexo_event,revision:((payload?.extendedProperties as Data)?.private as Data)?.nexo_revision,epoch,at:new Date().toISOString()});};try{const response=await this.fetcher('https://www.googleapis.com/calendar/v3/'+path,{method,headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});if(method!=='GET'&&response.status>=500)uncertain();return response;}catch(error){uncertain();throw new HttpError(502,method==='GET'?'Falha ao consultar o Google.':'O Google pode ter recebido a alteração. Confira a agenda e reconcilie o resultado antes de repetir.');}
  }
  async calendars(db:Tenant,guard:()=>void=()=>{}) {guard();
    const response=await this.request(db,'users/me/calendarList?maxResults=250','GET',undefined,guard);assert(response.ok,502,'Não foi possível listar as agendas do Google.');const result=await response.json() as {items?:Calendar[]};guard();return (result.items||[]).filter(x=>['owner','writer'].includes(x.accessRole)).map(x=>({id:x.id,name:x.summary}));
  }
  async sync(session:Session,id:string) {
    const {db}=this.store.authorize(session,id);assert(!this.locks.has(id),409,'Uma sincronização deste ambiente já está em andamento.');this.locks.add(id);
    try {
      const version=db.setting('google_epoch','legacy'),guard=()=>{this.guard(session,id,version);};guard();
      const calendar=encodeURIComponent(db.setting<string>('google_calendar','primary'));let pushed=0,pulled=0;const uncertain=db.setting<{remote_id:string;local_id:string;revision:string;epoch:string}|null>('google_uncertain',null);if(uncertain){assert(uncertain.epoch===version&&uncertain.remote_id&&uncertain.local_id,409,'Resultado Google incerto de outra conexão. Confira e registre a revisão antes de sincronizar.');const check=await this.request(db,'calendars/'+calendar+'/events/'+uncertain.remote_id,'GET',undefined,guard);guard();assert(check.ok,409,'O resultado anterior ainda não foi comprovado no Google. Confira a agenda e registre a revisão.');const remote=await check.json() as {extendedProperties?:{private?:{nexo_event?:string;nexo_revision?:string}}};guard();assert(remote.extendedProperties?.private?.nexo_event===uncertain.local_id&&remote.extendedProperties.private.nexo_revision===uncertain.revision,409,'A revisão anterior não foi confirmada no Google. Registre a conferência manual antes de prosseguir.');db.set('google_uncertain',null);db.audit(session.actor_id,'google:uncertain-reconciled',uncertain.local_id);}
      for(const event of db.list('appointments').filter(x=>x.origin!=='google')) {
        const remoteId=typeof event.google_id==='string'?event.google_id:event.id.replace(/-/g,'');
        if(event.google_synced_at===event.updated_at) continue;
        const payload={id:remoteId,summary:event.title,description:event.description||'',start:{dateTime:event.start,timeZone:'America/Bahia'},end:{dateTime:event.end,timeZone:'America/Bahia'},status:event.status==='cancelled'?'cancelled':'confirmed',extendedProperties:{private:{nexo_event:event.id,nexo_revision:event.updated_at}}};
        const existing=await this.request(db,'calendars/'+calendar+'/events/'+remoteId,'GET',undefined,guard);
        guard();assert(existing.ok||existing.status===404,502,'Não foi possível consultar um compromisso no Google.');
        let response:Response;
        if(existing.ok) {const remote=await existing.json() as {extendedProperties?:{private?:{nexo_event?:string;nexo_revision?:string}}};guard();assert(remote.extendedProperties?.private?.nexo_event===event.id,409,'Um identificador de evento pertence a outro aplicativo.');response=remote.extendedProperties?.private?.nexo_revision===event.updated_at?new Response(null,{status:204}):await this.request(db,'calendars/'+calendar+'/events/'+remoteId,'PUT',payload,guard);}
        else response=await this.request(db,'calendars/'+calendar+'/events','POST',payload,guard);
        guard();assert(response.ok,502,'Não foi possível enviar um compromisso ao Google.');
        const data={...event,google_id:remoteId,google_synced_at:event.updated_at};db.run('UPDATE records SET data=? WHERE id=?',JSON.stringify(data),event.id);pushed++;
      }
      let page='';const min=new Date(Date.now()-90*86400000).toISOString(),max=new Date(Date.now()+180*86400000).toISOString();
      for(let round=0;round<20;round++) {
        const query=new URLSearchParams({timeMin:min,timeMax:max,singleEvents:'true',showDeleted:'true',maxResults:'250',...(page?{pageToken:page}:{})});
        const response=await this.request(db,'calendars/'+calendar+'/events?'+query,'GET',undefined,guard);assert(response.ok,502,'Não foi possível trazer os compromissos do Google.');
        const data=await response.json() as {items?:{id:string;summary?:string;description?:string;status?:string;start?:{dateTime?:string;date?:string};end?:{dateTime?:string;date?:string};extendedProperties?:{private?:{nexo_event?:string}}}[];nextPageToken?:string};
        guard();for(const remote of data.items||[]) {
          if(remote.extendedProperties?.private?.nexo_event) {
            const local=db.entry('appointments',remote.extendedProperties.private.nexo_event);
            if(local && local.google_id===remote.id && local.google_synced_at===local.updated_at) {
              const next={title:remote.summary||local.title,description:remote.description||'',start:remote.start?.dateTime||local.start,end:remote.end?.dateTime||local.end,status:remote.status==='cancelled'?'cancelled':'scheduled'};
              if(Object.entries(next).some(([key,value])=>local[key]!==value)) {
                const updated=db.transaction(()=>db.update('appointments',local.id,next,session.actor_id,'Alteração recebida do Google'));
                db.run('UPDATE records SET data=? WHERE id=?',JSON.stringify({...updated,google_synced_at:updated.updated_at}),local.id);pulled++;
              }
            }
            continue;
          }
          const existing=db.list('appointments').find(x=>x.google_id===remote.id && x.google_calendar===calendar);
          if(!remote.start || !remote.end) {if(existing && remote.status==='cancelled') db.update('appointments',existing.id,{status:'cancelled'},session.actor_id,'Cancelamento recebido do Google');continue;}
          const value={title:remote.summary||'Compromisso do Google',description:remote.description||'',start:remote.start.dateTime||remote.start.date+'T00:00:00-03:00',end:remote.end.dateTime||remote.end.date+'T00:00:00-03:00',status:remote.status==='cancelled'?'cancelled':'scheduled',origin:'google',google_id:remote.id,google_calendar:calendar};
          if(existing)db.update('appointments',existing.id,value,session.actor_id,'Atualização recebida do Google');else db.insert('appointments',value,session.actor_id);pulled++;
        }
        page=data.nextPageToken||'';if(!page)break;
      }
      assert(!page,502,'A agenda possui mais eventos que o limite desta sincronização. Use uma agenda menor.');
      guard();db.set('google_last_sync',new Date().toISOString());db.audit(session.actor_id,'google:sync');return {pushed,pulled};
    } finally {this.locks.delete(id);}
  }
  async disconnect(session:Session,id:string) {const {db}=this.store.authorize(session,id),version=db.setting('google_epoch','legacy'),guard=()=>{this.guard(session,id,version);};guard();const tokens=this.store.secret<Tokens|null>(db,'google_tokens',null);if(tokens) {const response=await this.fetcher('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:tokens.refresh_token||tokens.access_token}),signal:AbortSignal.timeout(15000)});guard();assert(response.ok||response.status===400,502,'A revogação no Google falhou. Tente novamente.');}guard();db.set('google_tokens',null);db.set('google_epoch',randomUUID());db.audit(session.actor_id,'google:disconnected');}
}
