"use client";
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { authErrorMessage } from '@/lib/auth-errors';
import { PRIVACY_CONTACT_EMAIL } from '@/lib/privacy';
import { recordPrivacyConsent } from '@/lib/privacy-client';
import { PrivacyConsentField } from '@/components/PrivacyConsentField';

export default function PasswordPage(){
 const [email,setEmail]=useState(''),[loading,setLoading]=useState(true),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;void supabase.auth.getUser().then(({data,error})=>{if(!live)return;if(!error&&data.user?.email){setEmail(data.user.email);setLoading(false);return;}void supabase.auth.getSession().then(({data:s})=>{if(!live)return;if(s.session?.user?.email)setEmail(s.session.user.email);setLoading(false);});}).catch(()=>{if(live){setError('No pudimos verificar la sesión. Abre de nuevo el enlace de tu correo.');setLoading(false);}});return ()=>{live=false;};},[]);
 async function submit(event:FormEvent){
  event.preventDefault();setError('');
  if(password.length<12){setError('Usa al menos 12 caracteres.');return;}
  if(password!==confirmation){setError('Las contraseñas no coinciden.');return;}
  // La activación del usuario también exige consentimiento: sin él no se habilita la cuenta.
  if(!accepted){setError('Debes aceptar el aviso de privacidad para activar tu cuenta.');return;}
  setBusy(true);
  try{
   const {error}=await supabase.auth.updateUser({password});if(error)throw error;
   const isPortal=new URLSearchParams(window.location.search).get('portal')==='1';
   try{await (isPortal?recordPrivacyConsent('portal_signup'):recordPrivacyConsent('coach_activation'));}
   catch{setError(`Tu contraseña se guardó, pero no pudimos registrar el consentimiento. Escribe a ${PRIVACY_CONTACT_EMAIL} o inténtalo de nuevo.`);return;}
   setPassword('');setConfirmation('');
   if(isPortal){window.location.replace('/portal');return;}
   const role=await supabase.rpc('dietforge_is_admin');
   window.location.replace(!role.error&&role.data===true?'/admin':'/');
  }catch(e){setError(authErrorMessage(e));}finally{setBusy(false);}
 }
 return <div className="access-pending"><section className="df-card w-full"><span className="df-icon"><LockKeyhole size={24}/></span><h1 className="text-2xl font-semibold mt-6">Crea tu contraseña</h1>{loading?<p className="df-muted mt-4">Verificando tu correo…</p>:email?<><p className="df-muted text-sm mt-3">Correo validado: <strong>{email}</strong>. A partir de ahora entrarás con tu contraseña.</p><form onSubmit={submit} className="space-y-5 mt-6"><label className="df-label">Nueva contraseña<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} disabled={busy} className="df-input mt-2" value={password} onChange={e=>setPassword(e.target.value)}/></label><p className="df-muted text-xs">Al menos 12 caracteres. Puedes usar una frase larga que recuerdes.</p><label className="df-label">Repite tu contraseña<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} disabled={busy} className="df-input mt-2" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><PrivacyConsentField checked={accepted} onChange={setAccepted} disabled={busy} id="coach-privacy-consent" label="Acepto el aviso de privacidad de DietForge"/><button disabled={busy||!accepted} className="df-button w-full">{busy?'Guardando…':'Guardar contraseña y entrar'}</button></form></>:<p className="df-muted mt-4">Abre el enlace de validación o recuperación de tu correo para establecer la contraseña.</p>}{error&&<p role="alert" className="text-red-600 text-sm mt-4">{error}</p>}<Link href="/privacidad" target="_blank" rel="noopener noreferrer" className="inline-block text-brand-700 text-sm mt-6">Aviso de privacidad</Link><span className="mx-2 text-brand-700 text-sm">·</span><Link href="/" className="inline-block text-brand-700 text-sm">Volver al inicio</Link></section></div>;
}
