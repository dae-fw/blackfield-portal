// Supabase Edge Function: issue-badge
// Signs a badge on the server so the private key never sits in anyone's browser.
// Only a signed-in admin with two-factor (aal2) can call it; the badge is written to the register
// as that admin, through the same database rules the Admin page uses.
//
// Secret required (Edge Functions > Secrets): ISSUER_PRIVATE_JWK = the full contents of issuer-private-key.json
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase automatically.

import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://portal.blackfieldpartners.com", "http://localhost:4174"];
const ISSUER = "Blackfield Partners";
const PUBLIC_X = "lA3HUF-eey0x6HTBdX9oC_fz59uVyLU-NHWNlm610M8";
const PUBLIC_Y = "4HN4u0FnDTKYHWvvjh5cGOmkR9sEFeasxkuC5-ZHMPc";

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(origin: string | null, status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}
function b64u(bytes: Uint8Array) {
  let s = ""; bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function uid() {
  const a = crypto.getRandomValues(new Uint8Array(8)), abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "BFP-" + Array.from(a, (b) => abc[b % abc.length]).join("");
}
function text(v: unknown, max: number) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }

let signingKey: CryptoKey | null = null;
async function getKey() {
  if (signingKey) return signingKey;
  const jwk = JSON.parse(Deno.env.get("ISSUER_PRIVATE_JWK") ?? "{}");
  if (jwk.x !== PUBLIC_X || jwk.y !== PUBLIC_Y || !jwk.d) throw new Error("Signing key is missing or does not match the verification page.");
  signingKey = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return signingKey;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "Use POST." });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return reply(origin, 401, { error: "Sign in first." });

  // Act as the caller: database rules decide what they may do.
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const admin = await db.rpc("is_admin");
  if (admin.error || admin.data !== true) return reply(origin, 403, { error: "Only admins signed in with two-factor can issue badges." });

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply(origin, 400, { error: "Bad request." }); }
  const name = text(input.name, 80), title = text(input.title, 120), details = text(input.details, 300);
  const email = text(input.email, 120), resultId = text(input.result_id, 40);
  const date = text(input.date, 10);
  if (!name || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return reply(origin, 400, { error: "Name, badge, and date are required." });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(origin, 400, { error: "That email address does not look right." });

  const payload: Record<string, unknown> = { v: 1, id: uid(), n: name, b: title, d: date, i: ISSUER };
  if (details) payload.x = details;

  let token: string;
  try {
    const body = b64u(new TextEncoder().encode(JSON.stringify(payload)));
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await getKey(), new TextEncoder().encode(body)));
    token = body + "." + b64u(sig);
  } catch (e) {
    return reply(origin, 500, { error: (e as Error).message });
  }

  // A badge only counts once it is in the register.
  const ins = await db.from("badges").insert({ id: payload.id, token, payload, email: email || null, result_id: resultId || null });
  if (ins.error) return reply(origin, 400, { error: "Could not save the badge to the register: " + ins.error.message });

  return reply(origin, 200, { token, payload });
});
