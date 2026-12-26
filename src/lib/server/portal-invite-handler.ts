type Options = {
  url: string;
  publicKey: string;
  serviceKey?: string;
  siteUrl?: string;
  fetch: typeof fetch;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function userRpc(options: Options, token: string) {
  return (name: string, body: unknown = {}) =>
    options.fetch(new URL('/rest/v1/rpc/' + name, options.url), {
      method: 'POST',
      headers: {
        apikey: options.publicKey,
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
}

export function createPortalInviteHandler(options: Options) {
  return async (request: Request): Promise<Response> => {
    const fail = (message: string, status: number) => Response.json({ error: message }, { status });
    const token = request.headers.get('authorization');
    if (!token?.startsWith('Bearer ')) {
      return fail('Inicia sesión como coach para enviar la invitación.', 401);
    }

    try {
      const rpc = userRpc(options, token);
      const accessCheck = await rpc('dietforge_has_access');
      if (!accessCheck.ok || (await accessCheck.json()) !== true) {
        return fail('Acceso exclusivo para coaches activos.', 403);
      }

      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return fail('La solicitud debe contener datos válidos.', 400);
      }

      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const clientId = typeof body.clientId === 'number' ? body.clientId : Number(body.clientId);
      if (!emailPattern.test(email) || email.length > 254 || !Number.isInteger(clientId) || clientId <= 0) {
        return fail('Revisa el correo y el cliente seleccionado.', 400);
      }

      const membershipsRes = await rpc('dietforge_portal_memberships');
      if (!membershipsRes.ok) {
        return fail('No se pudo verificar el acceso del cliente.', 502);
      }
      const memberships = (await membershipsRes.json()) as {
        client_id?: number;
        email?: string;
        enabled?: boolean;
      }[];
      const allowed = memberships.some(
        (m) => m.client_id === clientId && m.enabled === true && (m.email ?? '').trim().toLowerCase() === email
      );
      if (!allowed) {
        return fail('Habilita primero el acceso del cliente antes de enviar el correo.', 403);
      }

      if (!options.serviceKey) {
        return fail('Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.', 503);
      }

      const origin = options.siteUrl?.trim() || new URL(request.url).origin;
      const inviteRedirect = new URL('/auth/callback?next=password&portal=1', origin);
      const inviteUrl = new URL('/auth/v1/invite', options.url);
      inviteUrl.searchParams.set('redirect_to', inviteRedirect.toString());

      const invited = await options.fetch(inviteUrl, {
        method: 'POST',
        headers: {
          apikey: options.serviceKey,
          Authorization: 'Bearer ' + options.serviceKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          data: { invited_by: 'dietforge-portal' },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (invited.ok) {
        return Response.json({ emailSent: true, alreadyRegistered: false, method: 'invite' });
      }
      if (invited.status === 429) {
        return fail('Espera 60 segundos antes de reenviar otro correo a este cliente.', 429);
      }

      // If the client already has a Supabase Auth user, send a one-click link that also lets them set a password.
      const otpRedirect = new URL('/auth/callback?next=password&portal=1', origin);
      const otpUrl = new URL('/auth/v1/otp', options.url);
      otpUrl.searchParams.set('redirect_to', otpRedirect.toString());
      const otp = await options.fetch(otpUrl, {
        method: 'POST',
        headers: {
          apikey: options.publicKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          create_user: false,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (otp.ok) {
        return Response.json({ emailSent: true, alreadyRegistered: true, method: 'magic_link' });
      }

      const otpError = (await otp.json().catch(() => ({}))) as {
        error_code?: string;
        msg?: string;
        message?: string;
        error_description?: string;
      };
      if (otp.status === 429 || otpError.error_code === 'over_email_send_rate_limit') {
        return fail('Espera 60 segundos antes de reenviar otro correo a este cliente.', 429);
      }
      const detail = otpError.msg || otpError.message || otpError.error_description || `HTTP ${otp.status}`;
      return fail(`Supabase/Resend rechazó el envío (${detail}).`, 502);
    } catch {
      return fail('No se pudo enviar el correo de acceso.', 502);
    }
  };
}
