import { supabase } from './supabase';
import {portalFailure} from './portal-errors';
import type { Client,TrainingProgram,MealPlan,MealPlanItem,Food,ClientMeasurement,WeekPlan } from '@/types';
import type { Activity } from './training-tracking';
export interface PortalMembership {owner_id:string;client_id:number;name:string;email:string;enabled:boolean}
export interface PortalData {client:Pick<Client,'id'|'name'|'next_check_in_date'>;trainingPrograms:TrainingProgram[];mealPlans:MealPlan[];mealPlanItems:MealPlanItem[];foods:Food[];measurements:ClientMeasurement[];weekPlans:WeekPlan[];activity:Activity[]}
export async function memberships():Promise<PortalMembership[]>{const {data,error,status}=await supabase.rpc('dietforge_portal_memberships');if(error)throw portalFailure(error,status);return data??[];}
export async function readPortal(owner:string,client:number):Promise<PortalData>{const {data,error,status}=await supabase.rpc('dietforge_portal_read',{o:owner,c:client});if(error)throw portalFailure(error,status);return data;}
export async function writeActivity(owner:string,client:number,activity:Activity){const {error,status}=await supabase.rpc('dietforge_activity_save',{o:owner,c:client,i:activity.id,k:activity.kind,d:activity.data});if(error)throw portalFailure(error,status);}
export async function grantPortal(client:number,email:string,enabled:boolean){const {error,status}=await supabase.rpc('dietforge_portal_grant',{c:client,mail:email.trim().toLowerCase(),enabled});if(error)throw portalFailure(error,status);}

export interface PortalInviteResult{emailSent:boolean;alreadyRegistered?:boolean;method?:'invite'|'magic_link'}

export async function invitePortalClient(clientId:number,email:string):Promise<PortalInviteResult>{
  const {data:{session}}=await supabase.auth.getSession();
  const token=session?.access_token;
  if(!token)throw new Error('Tu sesión expiró. Inicia sesión de nuevo para enviar el correo.');
  const res=await fetch('/api/portal/invite',{
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      Authorization:`Bearer ${token}`,
    },
    body:JSON.stringify({clientId,email:email.trim().toLowerCase()}),
  });
  const payload=await res.json().catch(()=>({})) as Partial<PortalInviteResult>&{error?:string};
  if(!res.ok){
    throw new Error(payload.error||'No se pudo enviar el correo de invitación.');
  }
  return {
    emailSent:Boolean(payload.emailSent),
    alreadyRegistered:payload.alreadyRegistered,
    method:payload.method,
  };
}
