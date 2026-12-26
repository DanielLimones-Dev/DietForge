'use client';
import Link from 'next/link';
import {PortalMenus} from './diet-menus/PortalMenus';
import {tabKeys} from './diet-menus/shared';
import {useEffect,useState,useCallback,useRef} from 'react';
import {supabase} from '@/lib/supabase';
import {db,retryCloudSave} from '@/lib/db';
import {readPortal,grantPortal,invitePortalClient,memberships,writeActivity} from '@/lib/client-portal';
import {SessionTracker} from './SessionTracker';
import {CareAgenda} from './CareAgenda';
import {trainingDateValue} from '@/lib/training';
import type {Activity} from '@/lib/training-tracking';
import {usePortalSync} from '@/lib/use-portal-sync';
import {PortalFailure,portalFailure} from '@/lib/portal-errors';
import {PortalCheckIn} from './PortalCheckIn';
import {extractRoutineOnlyCheckIn} from '@/lib/portal-checkin';
import {defaultPortalVisibility,extractPortalVisibility,type PortalModuleKey} from '@/lib/portal-visibility';
import {CoachCheckInInbox} from './CoachCheckInInbox';
import {ChallengeTracker} from './ChallengeTracker';
import {ClientChat} from './ClientChat';
import {CoachQuestionnaireSummary,PortalOnboardingQuestionnaire,extractQuestionnaireState} from './PortalOnboardingQuestionnaire';
import {CoachRoutineQuestionnaireSummary,PortalRoutineQuestionnaire} from './PortalRoutineQuestionnaire';
import {extractRoutineQuestionnaireState} from '@/lib/routine-questionnaire';
import {useDietNotice} from '@/lib/use-diet-notice';
import {PortalMesocycle} from './PortalMesocycle';
import {PortalDietCard,PortalPublishDrafts,PortalTabs} from './portal/PortalParts';
import {PortalHelpButton,PortalTutorialModal} from './PortalGuide';
import {ArrowLeft,CalendarDays,CheckCircle2,Copy,ExternalLink,HelpCircle,Mail,Salad,TrendingUp,X} from 'lucide-react';
type ClientCareProps={clientId:number;owner?:string;coach?:boolean;initialTab?:string;showAccess?:boolean;agendaOnly?:boolean;targetCheckIn?:string};
export function ClientCare(props:ClientCareProps){
 return <ClientCareContent key={`${props.owner??'coach'}:${props.clientId}:${!!props.coach}:${props.showAccess!==false}`} {...props}/>;
}
function ClientCareContent({clientId,owner:providedOwner,coach=false,initialTab,showAccess=true,agendaOnly=false,targetCheckIn}:ClientCareProps){
 const [dietTab,setDietTab]=useState<'plan'|'menus'>('plan');
 const [tutorialOpen,setTutorialOpen]=useState(false);
 const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [email,setEmail]=useState(coach?db.getClient(clientId)?.email??'':'');const [enabled,setEnabled]=useState(false);const [modality,setModality]=useState<'presencial'|'online'>(()=>coach?(db.getClient(clientId)?.modality??'presencial'):'presencial');const [tab,setTab]=useState(initialTab??(coach?'training':'diet'));const [date,setDate]=useState(trainingDateValue());
 const emailEdited=useRef(false);const accessVersion=useRef(0);const tutorialChecked=useRef(false);
 const read=useCallback(async()=>{
  let id=providedOwner;
  if(!id){const {data,error}=await supabase.auth.getUser();if(error)throw portalFailure(error);id=data.user?.id;}
  if(!id)throw new PortalFailure('session','Inicia sesión para consultar el expediente.');
  const result=await readPortal(id,clientId);
  return {id,result:coach?{...result,trainingPrograms:db.getTrainingPrograms(clientId)}:result};
 },[providedOwner,clientId,coach]);
 const sync=usePortalSync(read);
 const owner=sync.data?.id??providedOwner??'';const data=sync.data?.result??null;
 const load=sync.reload;
 useEffect(()=>{
  if(!message)return;
  const timer=window.setTimeout(()=>setMessage(''),5000);
  return ()=>window.clearTimeout(timer);
 },[message]);
 const toastNotice=message?(
  <div role="status" className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-[#0d1914]/95 px-4 py-3 text-sm text-emerald-50 shadow-2xl backdrop-blur-md">
   <CheckCircle2 size={17} className="shrink-0 text-emerald-400" aria-hidden="true"/>
   <span className="flex-1 leading-snug">{message}</span>
   <button type="button" onClick={()=>setMessage('')} aria-label="Cerrar notificación" className="shrink-0 rounded-md p-1 text-emerald-200/70 transition hover:bg-emerald-500/15 hover:text-emerald-50">
    <X size={15} aria-hidden="true"/>
   </button>
  </div>
 ):null;
 useEffect(()=>{
  if(coach||agendaOnly||!owner||!data||tutorialChecked.current)return;
  tutorialChecked.current=true;
  const key=`dietforge:portal-guide-seen:${owner}:${clientId}`;
  try{
   if(!localStorage.getItem(key)){
    localStorage.setItem(key,'1');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTutorialOpen(true);
   }
  }catch{/* Denied browser storage must not block portal rendering. */}
 },[coach,agendaOnly,owner,clientId,data]);
 // Entering Comida revalidates immediately: foods the coach just saved appear without a reload,
 // even if the polling lane was paused (hidden tab, terminal read error or backoff).
 // The first render is already covered by the initial read, so it does not duplicate it.
 const dietLoaded=useRef(false);
 useEffect(()=>{
  if(!dietLoaded.current){dietLoaded.current=true;return;}
  if(tab==='diet')void load();
 },[tab,load]);
 // Access metadata is independent from the polling lane and must never reset an edited email.
 useEffect(()=>{
  if(!coach||!showAccess||!owner)return;
  let live=true;const version=accessVersion.current;
  void memberships().then(entries=>{
   if(!live||version!==accessVersion.current)return;
   const entry=entries.find(m=>m.owner_id===owner&&m.client_id===clientId);
   setEnabled(entry?.enabled??false);if(entry&&!emailEdited.current)setEmail(entry.email);
  }).catch(error=>{if(live&&version===accessVersion.current)setMessage(portalFailure(error).message);});
  return ()=>{live=false;};
 },[coach,showAccess,owner,clientId]);
 const dietNotice=useDietNotice(owner,clientId,!coach&&!agendaOnly&&!sync.restricted);
 const markViewed=useCallback(async(id:string)=>{if(!coach)return;const {error}=await supabase.rpc('dietforge_notification_seen',{c:clientId,i:id});if(error){setMessage('Check-in abierto. No se pudo marcar la notificación como leída.');throw error;}},[coach,clientId]);
 const saveActivity=useCallback(async(activity:Activity)=>{await writeActivity(owner,clientId,activity);},[owner,clientId]);
 async function access(enable:boolean){accessVersion.current++;setBusy(true);try{await retryCloudSave();await grantPortal(clientId,email,enable);if(enable&&modality==='online'&&db.getClient(clientId)?.onboarding_questionnaire&&!qState.latestConfig){await writeActivity(owner,clientId,{id:crypto.randomUUID(),kind:'event',data:{date:trainingDateValue(),completed:false,title:'Cuestionario inicial Online',event_type:'onboarding_questionnaire',enabled:true,updated_at:new Date().toISOString()}});await load();}setEnabled(enable);if(!enable){setMessage('Acceso revocado.');return;}try{const invite=await invitePortalClient(clientId,email);setMessage(invite.alreadyRegistered?`Acceso habilitado y enlace de acceso enviado a ${email.trim().toLowerCase()}.`:`Acceso habilitado y correo de invitación enviado a ${email.trim().toLowerCase()}.`);}catch(mailError){setMessage(`Acceso habilitado, pero no se pudo enviar el correo (${(mailError as Error).message}). Comparte el enlace del portal con el cliente.`);}}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function toggleQuestionnaire(nextEnabled:boolean){if(!owner)return;setBusy(true);setMessage('');try{await writeActivity(owner,clientId,{id:qState.latestConfig?.id??crypto.randomUUID(),kind:'event',data:{date:trainingDateValue(),completed:false,title:'Cuestionario inicial Online',event_type:'onboarding_questionnaire',enabled:nextEnabled,updated_at:new Date().toISOString()}});await load();setMessage(nextEnabled?'Cuestionario inicial habilitado: el cliente lo verá al iniciar sesión.':'Cuestionario inicial deshabilitado.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function toggleRoutineOnly(nextEnabled:boolean){if(!owner)return;setBusy(true);setMessage('');try{await writeActivity(owner,clientId,{id:routineOnlyState.latestConfig?.id??crypto.randomUUID(),kind:'event',data:{date:trainingDateValue(),completed:false,title:'Check-in solo rutina',event_type:'routine_only_checkin',enabled:nextEnabled,updated_at:new Date().toISOString()}});await load();setMessage(nextEnabled?'Check-in de solo rutina habilitado para este cliente.':'Check-in completo restaurado para este cliente.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function toggleRoutineQuestionnaire(nextEnabled:boolean){if(!owner)return;setBusy(true);setMessage('');try{await writeActivity(owner,clientId,{id:routineQState.latestConfig?.id??crypto.randomUUID(),kind:'event',data:{date:trainingDateValue(),completed:false,title:'Cuestionario inicial de rutina',event_type:'routine_questionnaire',enabled:nextEnabled,updated_at:new Date().toISOString()}});await load();setMessage(nextEnabled?'Cuestionario de rutina habilitado: el cliente lo verá en Entrenamiento.':'Cuestionario de rutina deshabilitado.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 function changeModality(next:'presencial'|'online'){setModality(next);db.updateClient(clientId,{modality:next,onboarding_questionnaire:next==='online'});}
 async function publishProgram(id:number){
  // Drafts stay hidden from the portal until the coach publishes them.
  setBusy(true);setMessage('');
  try{const saved=db.updateTrainingProgram(id,{status:'active'});if(!saved)throw new Error('No encontramos la rutina. Recarga el expediente.');await retryCloudSave();await load();setMessage('Rutina publicada. El cliente ya puede verla en su portal.');}
  catch(e){setMessage((e as Error).message);}
  finally{setBusy(false);}
 }
 async function meal(plan:number,mealTime:string,rest:boolean,complete:boolean){setBusy(true);try{const existing=data?.activity.find(a=>a.kind==='meal'&&a.data.plan_id===plan&&a.data.meal_time===mealTime&&a.data.date===date&&a.data.rest===rest);await writeActivity(owner,clientId,{id:existing?.id??crypto.randomUUID(),kind:'meal',data:{date,plan_id:plan,meal_time:mealTime,rest,completed:complete}});await load();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 const syncNotice=<div role="status" className={sync.needsAttention?'care-notice':undefined}><span>{sync.message}</span>{sync.needsAttention&&!sync.offline&&<button onClick={()=>void load()}>Reintentar sincronización</button>}{sync.error?.kind==='session'&&<Link href="/">Ir a iniciar sesión</Link>}</div>;
 if(agendaOnly)return <>{sync.needsAttention?syncNotice:<div role="status" className="care-sync-status">{sync.message}</div>}{toastNotice}{!sync.restricted&&<CareAgenda data={data} clientName={coach?db.getClient(clientId)?.name:undefined} coach={coach} onSaved={()=>void load()} onSave={saveActivity} entrance/>}</>;
 const today=trainingDateValue();
 const qState=data?extractQuestionnaireState(data.activity):{latestConfig:null,enabled:false,response:null};
 const routineQState=data?extractRoutineQuestionnaireState(data.activity):{latestConfig:null,enabled:false,response:null,data:null};
 const routineOnlyState=data?extractRoutineOnlyCheckIn(data.activity):{latestConfig:null,enabled:false};
 const portalVisibility=data?extractPortalVisibility(data.activity):{latestConfig:null,visibility:defaultPortalVisibility};
 const visibleOrder:PortalModuleKey[]=['diet','training','progress','agenda','chat'];
 const activeTab=!coach&&data&&portalVisibility.visibility[tab as PortalModuleKey]===false?(visibleOrder.find(k=>portalVisibility.visibility[k])??tab):tab;
 const facts=!coach&&data?(()=>{
  const meals=data.activity.filter(a=>a.kind==='meal'&&a.data.date===date&&a.data.completed).length;
  const lastCheckIn=data.activity.filter(a=>a.kind==='checkin').map(a=>String(a.data.date)).sort().at(-1);
  const next=data.activity.filter(a=>a.kind==='appointment'&&a.data.status!=='cancelled'&&String(a.data.date)>=today).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date)))[0];
  return [
   {key:'diet' as const,icon:Salad,label:'Dieta de hoy',value:meals?meals===1?'1 comida marcada':meals+' comidas marcadas':'Sin comidas marcadas'},
   {key:'progress' as const,icon:TrendingUp,label:'Último check-in',value:lastCheckIn??'Aún sin enviar'},
   {key:'agenda' as const,icon:CalendarDays,label:'Próxima cita',value:next?(String(next.data.date)+(next.data.time?' · '+String(next.data.time):'')):'Sin agendar'},
  ].filter(item=>portalVisibility.visibility[item.key]);
 })():[];
 return <div className={`care-page portal-page${coach?' is-coach':''}`}>
  <header className="care-card portal-hero">
   <div className="portal-hero-copy">
    {coach&&<Link href={`/clients/${clientId}`} className="care-back-link"><ArrowLeft size={15} aria-hidden="true"/>Volver al expediente</Link>}
    <span className="portal-kicker">{coach?'Seguimiento del cliente':'Mi espacio'}</span>
    <h1>{data?.client.name??(sync.error?'Expediente no disponible':'Cargando expediente…')}</h1>
    <p>{coach?'Dieta, entrenamiento, progreso y agenda del cliente en un solo lugar.':'Tu dieta, tu rutina y tu progreso. Marca tus comidas y envía tu check-in cuando quieras.'}</p>
    {!coach&&data&&<div className="flex items-center gap-2 flex-wrap"><button type="button" onClick={()=>setTutorialOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--clinical-line)] bg-[var(--clinical-soft)] px-3 py-1 text-xs font-semibold text-[var(--clinical-text)]"><HelpCircle size={13} aria-hidden="true"/>¿Cómo funciona? · Tutorial</button></div>}
    {syncNotice}
   </div>
   {!!facts.length&&<div className="portal-facts">{facts.map(fact=><button type="button" key={fact.label} className="portal-fact" onClick={()=>setTab(fact.key)}><span className="portal-fact-icon" aria-hidden="true"><fact.icon size={17}/></span><span className="portal-fact-copy"><small>{fact.label}</small><strong>{fact.value}</strong></span></button>)}</div>}
  </header>
  {coach&&showAccess&&<section className="care-card portal-access-card space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
    <div className="flex items-center gap-2.5 flex-wrap">
     <span className="portal-kicker">Portal del cliente</span>
     <span className={enabled?'portal-status is-on':'portal-status is-off'} style={{padding:'3px 10px',fontSize:11}}>{enabled?'Acceso habilitado':'Sin acceso activo'}</span>
    </div>
    <div className="flex items-center gap-2 flex-wrap">
     <a className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-emerald-100/90 transition hover:bg-white/[0.07]" href="/portal" target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden="true"/>Abrir portal</a>
     <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-emerald-100/90 transition hover:bg-white/[0.07]" onClick={()=>void navigator.clipboard.writeText(window.location.origin+'/portal').then(()=>setMessage('Enlace copiado.')).catch(()=>setMessage('Copia el enlace desde Abrir portal.'))}><Copy size={13} aria-hidden="true"/>Copiar enlace</button>
    </div>
   </div>
   <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end">
    <div className="space-y-1.5">
     <label htmlFor="portal-client-email" className="block text-xs font-medium text-emerald-100/70">Correo autorizado</label>
     <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1">
       <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/60" aria-hidden="true"/>
       <input id="portal-client-email" type="email" placeholder="cliente@correo.com" value={email} onChange={e=>{emailEdited.current=true;setEmail(e.target.value);}} className="h-10 w-full rounded-xl border border-white/12 bg-black/25 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:outline-none"/>
      </div>
      <button type="button" disabled={busy||!email} onClick={()=>void access(true)} className="h-10 rounded-xl bg-emerald-400 px-4 text-xs font-semibold text-emerald-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-45">{enabled?'Reenviar acceso':'Habilitar'}</button>
      <button type="button" disabled={busy||!enabled} onClick={()=>void access(false)} className="h-10 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-xs font-medium text-emerald-50/85 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40">Revocar</button>
     </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
     <div className="inline-flex items-center rounded-xl border border-white/10 bg-black/25 p-1">
      <span className="px-2 text-[11px] font-medium text-emerald-100/55">Modalidad</span>
      {(['presencial','online'] as const).map(mod=><button key={mod} type="button" disabled={busy} onClick={()=>changeModality(mod)} className={modality===mod?'rounded-lg bg-emerald-400 px-2.5 py-1 text-xs font-semibold text-emerald-950 transition':'rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-100/75 transition hover:text-white'}>{mod==='online'?'Online':'Presencial'}</button>)}
     </div>
     {(modality==='online'||qState.enabled)&&<button type="button" disabled={busy} onClick={()=>void toggleQuestionnaire(!qState.enabled)} className={qState.enabled?'inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-400/15 px-3 py-2 text-xs font-medium text-emerald-200 transition':'inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-emerald-100/70 transition hover:bg-white/[0.06]'}><span className={qState.enabled?'h-1.5 w-1.5 rounded-full bg-emerald-400':'h-1.5 w-1.5 rounded-full bg-white/30'} aria-hidden="true"/>{qState.response?'Cuestionario completado':qState.enabled?'Cuestionario inicial: Activo':'Cuestionario inicial'}</button>}
     <button type="button" disabled={busy} onClick={()=>void toggleRoutineOnly(!routineOnlyState.enabled)} className={routineOnlyState.enabled?'inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-400/15 px-3 py-2 text-xs font-medium text-emerald-200 transition':'inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-emerald-100/70 transition hover:bg-white/[0.06]'}><span className={routineOnlyState.enabled?'h-1.5 w-1.5 rounded-full bg-emerald-400':'h-1.5 w-1.5 rounded-full bg-white/30'} aria-hidden="true"/>{routineOnlyState.enabled?'Check-in: Solo rutina':'Solo rutina'}</button>
     <button type="button" disabled={busy} onClick={()=>void toggleRoutineQuestionnaire(!routineQState.enabled)} className={routineQState.enabled?'inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-400/15 px-3 py-2 text-xs font-medium text-emerald-200 transition':'inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-emerald-100/70 transition hover:bg-white/[0.06]'}><span className={routineQState.enabled?'h-1.5 w-1.5 rounded-full bg-emerald-400':'h-1.5 w-1.5 rounded-full bg-white/30'} aria-hidden="true"/>{routineQState.response?'Cuestionario rutina: Listo':routineQState.enabled?'Cuestionario rutina: Activo':'Cuestionario rutina'}</button>
    </div>
   </div>
  </section>}
  {toastNotice}
  {!coach&&data&&qState.enabled&&!qState.response&&<PortalOnboardingQuestionnaire onSave={saveActivity} onSaved={()=>void load()}/>}
  <PortalTabs tab={activeTab} onChange={setTab} dietPending={dietNotice.pending} animate={!coach} visibleTabs={coach?undefined:portalVisibility.visibility}/>
  {data&&<div className="portal-panels">
  <div className="care-tab-panel portal-panel" id="portal-panel-training" aria-labelledby="portal-tab-training" tabIndex={-1} hidden={activeTab!=='training'} inert={activeTab!=='training'}>{!coach&&<PortalHelpButton topic="training" routineOnly={routineOnlyState.enabled}/>}{!coach&&data&&routineQState.enabled&&!routineQState.response&&<PortalRoutineQuestionnaire onSave={saveActivity} onSaved={()=>void load()}/>}{coach&&routineQState.response&&<CoachRoutineQuestionnaireSummary response={routineQState.response}/>}{(!coach||data.trainingPrograms.length>0)&&<PortalMesocycle programs={data.trainingPrograms} coach={coach}/>}{coach&&<PortalPublishDrafts programs={data.trainingPrograms} busy={busy} onPublish={id=>void publishProgram(id)} clientId={clientId}/>}<SessionTracker key={`${owner}-${clientId}`} owner={owner} clientId={clientId} programs={data.trainingPrograms} activity={data.activity} onSaved={()=>void load()} clientMode={!coach}/></div>
  <div className="care-tab-panel portal-panel" id="portal-panel-agenda" aria-labelledby="portal-tab-agenda" tabIndex={-1} hidden={activeTab!=='agenda'} inert={activeTab!=='agenda'}>{!coach&&<PortalHelpButton topic="agenda" routineOnly={routineOnlyState.enabled}/>}<CareAgenda data={data} coach={coach} onSaved={()=>void load()} onSave={saveActivity}/></div>
  <div className="care-tab-panel portal-panel" id="portal-panel-diet" aria-labelledby="portal-tab-diet" tabIndex={-1} hidden={activeTab!=='diet'} inert={activeTab!=='diet'}>{!coach&&<PortalHelpButton topic="diet" routineOnly={routineOnlyState.enabled}/>}<nav className="dm-diet-tabs" aria-label="Opciones de alimentación" role="tablist" onKeyDown={tabKeys}><button role="tab" id="portal-plan-tab" aria-selected={dietTab==='plan'} aria-controls="portal-plan-panel" tabIndex={dietTab==='plan'?0:-1} onClick={()=>setDietTab('plan')}>Plan de alimentación</button><button role="tab" id="portal-menus-tab" aria-selected={dietTab==='menus'} aria-controls="portal-menus-panel" tabIndex={dietTab==='menus'?0:-1} onClick={()=>setDietTab('menus')}>Mis menús</button></nav><div role="tabpanel" id="portal-plan-panel" aria-labelledby="portal-plan-tab" hidden={dietTab!=='plan'}><PortalDietCard plans={data.mealPlans} items={data.mealPlanItems} foods={data.foods} activity={data.activity} date={date} onDate={setDate} busy={busy} onMeal={meal} notice={{pending:dietNotice.pending,error:dietNotice.error,failed:dietNotice.failed,closing:dietNotice.closing,close:()=>void dietNotice.close()}}/></div>{dietTab==='menus'&&<div role="tabpanel" id="portal-menus-panel" aria-labelledby="portal-menus-tab"><PortalMenus key={`${owner}:${clientId}`} owner={owner} clientId={clientId} coach={coach}/></div>}</div>
  <div className="care-tab-panel portal-panel" id="portal-panel-progress" aria-labelledby="portal-tab-progress" tabIndex={-1} hidden={activeTab!=='progress'} inert={activeTab!=='progress'}>{!coach&&<PortalHelpButton topic="progress" routineOnly={routineOnlyState.enabled}/>}{coach&&qState.response&&<CoachQuestionnaireSummary response={qState.response}/>}<ChallengeTracker activity={data.activity} coach={coach} onSave={saveActivity} onSaved={()=>void load()}/>{coach?<CoachCheckInInbox key={`${owner}-${clientId}`} clientId={clientId} clientName={data.client.name} activity={data.activity} canImport={coach} targetId={activeTab==='progress'?targetCheckIn:undefined} onViewed={markViewed}/>:<PortalCheckIn key={`${owner}-${clientId}`} owner={owner} clientId={clientId} activity={data.activity} routineOnly={routineOnlyState.enabled} targetId={activeTab==='progress'?targetCheckIn:undefined} onViewed={markViewed} onSaved={()=>void load()}/>}{data.measurements.length>0&&<section className="care-card portal-section"><header className="portal-section-head"><div><span className="portal-kicker">Historial</span><h2>Evaluaciones del coach</h2><p>Peso y composición registrados en cada evaluación.</p></div></header><div className="care-table-wrap"><table><thead><tr><th>Fecha</th><th>Peso</th><th>Grasa corporal</th></tr></thead><tbody>{data.measurements.map(m=><tr key={m.id}><td>{m.date.slice(0,10)}</td><td>{m.weight} kg</td><td>{m.body_fat!=null?`${m.body_fat}%`:'Sin registrar'}</td></tr>)}</tbody></table></div></section>}</div>
  <div className="care-tab-panel portal-panel" id="portal-panel-chat" aria-labelledby="portal-tab-chat" tabIndex={-1} hidden={activeTab!=='chat'} inert={activeTab!=='chat'}>{!coach&&<PortalHelpButton topic="chat" routineOnly={routineOnlyState.enabled}/>}<ClientChat activity={data.activity} coach={coach} clientName={data.client.name} onSave={saveActivity} onSaved={()=>void load()}/></div>
  </div>}
  {!coach&&data&&<PortalTutorialModal open={tutorialOpen} onClose={()=>setTutorialOpen(false)} visibility={portalVisibility.visibility} routineOnly={routineOnlyState.enabled} onSelectTab={setTab}/>}
 </div>;
}
