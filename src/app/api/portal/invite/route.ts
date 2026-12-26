import 'server-only';
import { createPortalInviteHandler } from '@/lib/server/portal-invite-handler';

export const runtime = 'nodejs';

const options = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  publicKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  fetch,
});

export async function POST(request: Request) {
  return createPortalInviteHandler(options())(request);
}
