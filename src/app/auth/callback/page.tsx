"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { parseEmailAccess } from "@/lib/email-access";
import { LoadingScreen } from "@/components/LoadingScreen";

export default function AuthCallback() {
  const router = useRouter();
  const attempt = useRef<Promise<string> | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    attempt.current ??= (async () => {
      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(url.hash.startsWith("#") ? url.hash.slice(1) : url.hash);
      const queryType = url.searchParams.get("type");
      const hashType = hashParams.get("type");
      const next = url.searchParams.get("next");
      const isPortal = url.searchParams.get("portal") === "1";

      if (url.searchParams.has("token_hash")) {
        const input =
          queryType === "recovery"
            ? { token_hash: url.searchParams.get("token_hash")!, type: "recovery" as const }
            : parseEmailAccess(url.href, "", process.env.NEXT_PUBLIC_SUPABASE_URL!, window.location.origin);
        window.history.replaceState(null, "", "/auth/callback");
        const { error } = await supabase.auth.verifyOtp(input);
        if (error) throw error;
      } else if (url.searchParams.has("code")) {
        const code = url.searchParams.get("code")!;
        window.history.replaceState(null, "", "/auth/callback");
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      } else if (hashParams.has("access_token") && hashParams.has("refresh_token")) {
        const access_token = hashParams.get("access_token")!;
        const refresh_token = hashParams.get("refresh_token")!;
        window.history.replaceState(null, "", "/auth/callback");
        const { error } = await supabase.auth.setSession({ access_token, refresh_token });
        if (error) throw error;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) {
        const linkError = hashParams.get("error_code") || url.searchParams.get("error_code") || hashParams.get("error") || url.searchParams.get("error");
        if (linkError === "otp_expired") {
          throw new Error("Este enlace de un solo uso ya expiró o ya fue abierto antes. Solicita un enlace nuevo para entrar.");
        }
        throw new Error("El enlace no es válido o ya expiró. Solicita otro desde el inicio.");
      }

      if (
        next === "password" ||
        queryType === "recovery" ||
        hashType === "recovery" ||
        queryType === "invite" ||
        hashType === "invite"
      ) {
        return isPortal || queryType === "invite" || hashType === "invite"
          ? "/auth/password?portal=1"
          : "/auth/password";
      }
      if (next === "admin") {
        const role = await supabase.rpc("dietforge_is_admin");
        if (role.error || role.data !== true) throw new Error("Esta cuenta no tiene permiso de administrador.");
        return "/admin";
      }
      if (next === "portal") return "/portal";
      return "/";
    })();
    attempt.current.then(path => { if (live) router.replace(path); }).catch(error => {
      if (live) setError(error instanceof Error ? error.message : "No se pudo verificar el acceso.");
    });
    return () => { live = false; };
  }, [router]);
  if (!error) return <LoadingScreen />;
  return <div role="alert" className="min-h-screen grid place-content-center gap-4 p-6 text-center max-w-md mx-auto">
    <p>{error}</p>
    <div className="flex items-center justify-center gap-4 flex-wrap">
      <Link href="/portal" className="text-brand-600 underline font-medium">Ir al portal del cliente</Link>
      <Link href="/" className="text-brand-600 underline">Volver al inicio</Link>
    </div>
  </div>;
}
