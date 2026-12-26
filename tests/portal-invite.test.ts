import test from "node:test";
import assert from "node:assert/strict";
import { createPortalInviteHandler } from "../src/lib/server/portal-invite-handler";

function makeRequest(body: unknown, authHeader = "Bearer user-jwt") {
  return new Request("https://dietforge.com.mx/api/portal/invite", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: JSON.stringify(body),
  });
}

test("returns 401 when Authorization header is missing", async () => {
  const handler = createPortalInviteHandler({
    url: "https://proj.supabase.co",
    publicKey: "anon-key",
    serviceKey: "service-key",
    fetch: async () => new Response("{}", { status: 200 }),
  });

  const res = await handler(makeRequest({ clientId: 3, email: "client@example.com" }, ""));
  assert.equal(res.status, 401);
});

test("returns 400 when email or clientId is invalid", async () => {
  const handler = createPortalInviteHandler({
    url: "https://proj.supabase.co",
    publicKey: "anon-key",
    serviceKey: "service-key",
    fetch: async () => new Response("true", { status: 200 }),
  });

  const res = await handler(makeRequest({ clientId: 0, email: "not-an-email" }));
  assert.equal(res.status, 400);
});

test("returns 403 when caller does not have active coach access", async () => {
  const handler = createPortalInviteHandler({
    url: "https://proj.supabase.co",
    publicKey: "anon-key",
    serviceKey: "service-key",
    fetch: async () => new Response("false", { status: 200 }),
  });

  const res = await handler(makeRequest({ clientId: 3, email: "client@example.com" }));
  assert.equal(res.status, 403);
});

test("sends Supabase invite when client is not yet registered", async () => {
  const calls: Array<{ url: string; body?: string }> = [];
  const handler = createPortalInviteHandler({
    url: "https://proj.supabase.co",
    publicKey: "anon-key",
    serviceKey: "service-key",
    siteUrl: "https://www.dietforge.com.mx",
    fetch: async (input, init) => {
      const url = String(input);
      calls.push({ url, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/rest/v1/rpc/dietforge_has_access")) {
        return new Response("true", { status: 200 });
      }
      if (url.endsWith("/rest/v1/rpc/dietforge_portal_memberships")) {
        return new Response(
          JSON.stringify([{ owner_id: "o1", client_id: 3, name: "Ana", email: "client@example.com", enabled: true }]),
          { status: 200 }
        );
      }
      if (url.includes("/auth/v1/invite")) {
        return new Response(JSON.stringify({ id: "u1" }), { status: 200 });
      }
      return new Response("{}", { status: 500 });
    },
  });

  const res = await handler(makeRequest({ clientId: 3, email: "Client@Example.com" }));
  const data = await res.json();

  assert.equal(res.status, 200);
  assert.deepEqual(data, { emailSent: true, alreadyRegistered: false, method: "invite" });
  const inviteCall = calls.find((c) => c.url.includes("/auth/v1/invite"));
  assert.ok(
    inviteCall?.url.includes(
      "redirect_to=https%3A%2F%2Fwww.dietforge.com.mx%2Fauth%2Fcallback%3Fnext%3Dpassword%26portal%3D1"
    )
  );
});

test("falls back to magic_link OTP when user is already registered", async () => {
  const calls: Array<{ url: string; body?: string }> = [];
  const handler = createPortalInviteHandler({
    url: "https://proj.supabase.co",
    publicKey: "anon-key",
    serviceKey: "service-key",
    siteUrl: "https://www.dietforge.com.mx",
    fetch: async (input, init) => {
      const url = String(input);
      calls.push({ url, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/rest/v1/rpc/dietforge_has_access")) {
        return new Response("true", { status: 200 });
      }
      if (url.endsWith("/rest/v1/rpc/dietforge_portal_memberships")) {
        return new Response(
          JSON.stringify([{ owner_id: "o1", client_id: 3, name: "Ana", email: "client@example.com", enabled: true }]),
          { status: 200 }
        );
      }
      if (url.includes("/auth/v1/invite")) {
        return new Response(JSON.stringify({ msg: "A user with this email address has already been registered" }), {
          status: 422,
        });
      }
      if (url.includes("/auth/v1/otp")) {
        return new Response("{}", { status: 200 });
      }
      return new Response("{}", { status: 500 });
    },
  });

  const res = await handler(makeRequest({ clientId: 3, email: "client@example.com" }));
  const data = await res.json();

  assert.equal(res.status, 200);
  assert.deepEqual(data, { emailSent: true, alreadyRegistered: true, method: "magic_link" });
  const otpCall = calls.find((c) => c.url.includes("/auth/v1/otp"));
  assert.ok(otpCall);
  assert.ok(otpCall.body?.includes('"create_user":false'));
});
