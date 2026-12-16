import type { PhotoAngle } from '@/types';
import type { Activity } from './training-tracking';
import { validTrainingDate, trainingDateValue } from './training';

export type PortalCheckInMode = 'full' | 'routine_only';
export const measurementFields = { neck:'Cuello', shoulders:'Hombros', chest:'Pecho', waist:'Cintura', hips:'Cadera', left_arm:'Brazo izquierdo', right_arm:'Brazo derecho', left_thigh:'Muslo izquierdo', right_thigh:'Muslo derecho', left_calf:'Pantorrilla izquierda', right_calf:'Pantorrilla derecha' } as const;
export const adherenceFields = { meals:'Alimentación', supplements:'Suplementos', training:'Entrenamiento', cardio:'Cardio' } as const;
export const wellbeingFields = { energy:'Energía', sleep:'Sueño', hunger:'Hambre', libido:'Libido', digestion:'Digestión' } as const;
export const routineAdherenceFields = { training:'Entrenamiento', cardio:'Cardio' } as const;
export const routineWellbeingFields = { energy:'Energía', sleep:'Sueño' } as const;
export const photoAngles: Record<PhotoAngle,string> = { front_relaxed:'Frente relajado', back_relaxed:'Espalda relajada', front_double_biceps:'Doble bíceps frontal', back_lat_spread:'Expansión dorsal posterior', side_chest:'Pecho lateral', side_triceps:'Tríceps lateral', ab_thigh:'Abdomen y muslo', most_muscular:'Más muscular' };
// Private bucket paths are stored by reference; signed URLs are resolved only when a photo is shown.
export const portalCheckInPhotoPath = /^[a-f0-9-]{36}\/\d+\/[a-f0-9-]{36}\.(jpg|png|webp)$/;
export interface PortalCheckInPhoto { angle:PhotoAngle; path:string }
export interface PortalCheckInDraft { mode?:PortalCheckInMode; date:string; weight:string; measurements:Record<string,string>; adherence:Record<string,string>; notes:string; photos:PortalCheckInPhoto[] }
export interface PortalCheckInData extends Record<string,unknown> { mode?:PortalCheckInMode; date:string; weight?:number; measurements?:Record<string,number>; adherence?:Record<string,number>; notes:string; photos:PortalCheckInPhoto[] }
export function extractRoutineOnlyCheckIn(activity:Activity[]) {
 const configs=activity
  .filter(a=>a.kind==='event'&&a.data?.event_type==='routine_only_checkin')
  .sort((a,b)=>String(a.data?.updated_at??a.data?.date??'').localeCompare(String(b.data?.updated_at??b.data?.date??'')));
 const latestConfig=configs.at(-1)??null;
 return { latestConfig, enabled:Boolean(latestConfig?.data?.enabled) };
}
export function emptyPortalCheckIn(mode:PortalCheckInMode='full'):PortalCheckInDraft { return {mode,date:trainingDateValue(),weight:'',measurements:{},adherence:{},notes:'',photos:[]}; }
export function validatePortalCheckIn(draft:PortalCheckInDraft, modeOverride?:PortalCheckInMode):{errors:string[];data:PortalCheckInData|null} {
 const mode:PortalCheckInMode=modeOverride??draft.mode??'full';
 const errors:string[]=[];
 if(!validTrainingDate(draft.date))errors.push('Selecciona una fecha válida.');
 const number=(raw:string,label:string,min:number,max:number,required=false)=>{if(!raw.trim()){if(required)errors.push(`${label} es obligatorio.`);return undefined;}const n=Number(raw);if(!Number.isFinite(n)||n<min||n>max){errors.push(`${label} debe estar entre ${min} y ${max}.`);return undefined;}return n;};
 const weight=number(draft.weight,'El peso',20,500,mode!=='routine_only');
 const measurements:Record<string,number>={},adherence:Record<string,number>={};
 for(const [key,label] of Object.entries(measurementFields)){const n=number(draft.measurements[key]??'',label,0.1,300);if(n!==undefined)measurements[key]=n;}
 const activeAdherence=mode==='routine_only'?routineAdherenceFields:adherenceFields;
 const activeWellbeing=mode==='routine_only'?routineWellbeingFields:wellbeingFields;
 for(const [key,label] of Object.entries({...activeAdherence,...activeWellbeing})){const isWellbeing=key in activeWellbeing;const n=number(draft.adherence[key]??'',label,isWellbeing?1:0,isWellbeing?5:100);if(n!==undefined){if(isWellbeing&&!Number.isInteger(n))errors.push(`${label} debe ser un número entero.`);adherence[key]=n;}}
 if(draft.notes.length>5000)errors.push('Las notas admiten hasta 5000 caracteres.');
 if(draft.photos.length>8||new Set(draft.photos.map(p=>p.angle)).size!==draft.photos.length||draft.photos.some(p=>!Object.prototype.hasOwnProperty.call(photoAngles,p.angle)||!p.path.trim()))errors.push('Revisa las fotos: máximo una por ángulo.');
 if(errors.length||(mode!=='routine_only'&&weight===undefined))return {errors,data:null};
 return {errors,data:{...(mode==='routine_only'?{mode}:{}),date:draft.date,...(weight!==undefined?{weight}:{}),...(Object.keys(measurements).length?{measurements}:{}),...(Object.keys(adherence).length?{adherence}:{}),notes:draft.notes.trim(),photos:draft.photos.map(p=>({...p}))}};
}
