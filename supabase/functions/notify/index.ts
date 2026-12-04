// Supabase Edge Function: notify
// Sends Blackfield Partners emails through Resend, with our own templates.
//   { kind: "result", result_id }  called by the test page right after a result is saved.
//        Emails the test taker a receipt (if they gave an email) and sends you a notice.
//        Works once per result, only within 15 minutes of submission.
//   { kind: "badge", badge_id }    called by the Admin page after a badge is issued (admins only).
//        Emails the recipient their credential and sends you a notice.
//
// Secrets (Edge Functions > Secrets):
//   RESEND_API_KEY  from resend.com
//   NOTIFY_EMAIL    where your notices go
//   MAIL_FROM       optional, e.g. Blackfield Partners <noreply@blackfieldpartners.com>
//   REPLY_TO        optional; where replies go (defaults to NOTIFY_EMAIL)
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://portal.blackfieldpartners.com", "http://localhost:4174"];
const PORTAL = "https://portal.blackfieldpartners.com/";

// --- templates start (plain JS so they can be previewed locally) ---
// Style C, "Warm modern": blush canvas, rounded white card, red header for credentials, soft color tiles.
const TESTS = {
  police: { title: "Behavioral Test: Uniformed Personnel" },
  teacher: { title: "Scenario Activity: Teachers" },
};
const C = { bg: "#F6EEE8", card: "#FFFFFF", ink: "#221A16", body: "#5B504A", muted: "#9A8D85", rule: "#EFE5DD", soft: "#FBF7F4",
  accent: "#B23A26", deep: "#8A2B1D", blush: "#FBE9E1", sage: "#2F5D3A", sageTint: "#E6EFE7" };
const SANS = "'Jost', -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function fmtDate(d) {
  const x = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T12:00:00+08:00") : new Date(d);
  return x.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Manila" });
}
function first(name) { return esc(String(name).split(" ")[0]); }
function button(href, label, primary) {
  const s = primary ? `background:${C.accent};color:#FFFFFF;border:1px solid ${C.accent}` : `background:#FFFFFF;color:${C.ink};border:1px solid #E4D6CD`;
  return `<a href="${esc(href)}" style="display:inline-block;${s};border-radius:999px;font:500 14px/1 ${SANS};letter-spacing:.02em;text-decoration:none;padding:15px 24px;margin:0 8px 10px 0">${esc(label)}</a>`;
}
function p(text, size) { return `<p style="margin:0 0 16px;font:300 ${size || 16}px/1.65 ${SANS};color:${C.body}">${text}</p>`; }
function rows(pairs) {
  return pairs.filter((x) => x[1]).map((x, i) =>
    `<tr><td style="padding:11px 0;${i ? `border-top:1px solid ${C.rule};` : ""}font:500 10.5px/1.4 ${SANS};letter-spacing:.16em;text-transform:uppercase;color:${C.muted};width:38%;vertical-align:top">${esc(x[0])}</td>` +
    `<td style="padding:11px 0;${i ? `border-top:1px solid ${C.rule};` : ""}font:400 15px/1.5 ${SANS};color:${C.ink}">${esc(x[1])}</td></tr>`).join("");
}
function panel(pairs) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;background:${C.soft};border-radius:14px"><tr><td style="padding:6px 20px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows(pairs)}</table></td></tr></table>`;
}
function tile(label, value, green) {
  return `<div style="background:${green ? C.sageTint : C.blush};border-radius:12px;padding:14px"><div style="font:500 10px/1 ${SANS};letter-spacing:.16em;text-transform:uppercase;color:${green ? C.sage : C.muted}">${esc(label)}</div>` +
    `<div style="font:500 15px/1.3 ${SANS};color:${green ? C.sage : C.ink};margin-top:8px">${value}</div></div>`;
}
function pill(text) {
  return `<span style="display:inline-block;background:${C.sageTint};color:${C.sage};border-radius:999px;font:500 12px/1 ${SANS};padding:8px 14px">${text}</span>`;
}
// One frame for every email: brand line with the mark, a rounded white card (optionally with a red header), a quiet footer.
function layout({ title, preheader, hero, body, footer }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>@import url('https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600&display=swap');
@media (max-width:620px){.pad{padding-left:22px!important;padding-right:22px!important}.h{font-size:26px!important}.stack{display:block!important;width:100%!important;padding:0 0 8px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td align="center" style="padding:4px 0 22px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
  <td style="padding-right:9px;vertical-align:middle"><div style="width:10px;height:10px;border-radius:50%;background:${C.accent}"></div></td>
  <td style="vertical-align:middle;font:500 17px/1 ${SANS};letter-spacing:.01em;color:${C.deep}">Blackfield Partners</td></tr></table></td></tr>
<tr><td style="background:${C.card};border-radius:22px;box-shadow:0 10px 30px rgba(120,60,40,.10)">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${hero || ""}<tr><td class="pad" style="padding:34px 40px 34px">${body}</td></tr></table></td></tr>
<tr><td align="center" style="padding:20px 30px 0;font:300 12px/1.6 ${SANS};color:${C.muted}">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
function h1(text) { return `<h1 class="h" style="margin:0 0 12px;font:500 30px/1.15 ${SANS};letter-spacing:-.015em;color:${C.ink}">${text}</h1>`; }

function resultReceipt(r) {
  const t = TESTS[r.test] || { title: "Assessment" };
  return {
    subject: "We received your " + t.title.split(":")[0].toLowerCase(),
    html: layout({
      title: "Thank you, " + r.name.split(" ")[0],
      preheader: `Thank you, ${r.name}. Your responses were received.`,
      body: pill("● Received") + `<div style="height:18px"></div>` +
        h1(`Thank you, <span style="color:${C.accent}">${first(r.name)}.</span>`) +
        p(`Your responses to the <b style="font-weight:500;color:${C.ink}">${esc(t.title)}</b> were received. Keep this email for your records.`) +
        panel([["Name", r.name], ["Organization", r.org], ["Department", r.department], ["Submitted", fmtDate(r.created_at)]]) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${C.blush};border-radius:12px;padding:14px 18px">` +
        `<span style="font:500 10.5px/1 ${SANS};letter-spacing:.16em;text-transform:uppercase;color:${C.muted}">Reference</span>` +
        `<span style="font:500 16px/1 ${SANS};color:${C.deep};margin-left:12px;letter-spacing:.04em">${esc(r.id)}</span></td></tr></table>` +
        `<div style="height:18px"></div>` +
        p("If anything above is wrong, reply to this email with the changes and your reference.", 14),
      footer: "You received this because this address was entered when the assessment was taken. Sample items for demonstration.",
    }),
  };
}

function badgeEmail(b, verifyUrl, linkedInUrl) {
  const x = b.payload;
  const hero = `<tr><td align="center" style="background:${C.deep};background-image:linear-gradient(135deg,${C.accent} 0%,#7A2418 100%);border-radius:22px 22px 0 0;padding:36px 28px 32px">
    <div style="width:86px;height:86px;border-radius:50%;background:#FFFFFF;margin:0 auto 16px;text-align:center;font:500 34px/86px ${SANS};color:${C.deep}">&#10003;</div>
    <div style="font:500 11px/1 ${SANS};letter-spacing:.22em;text-transform:uppercase;color:#FFD9CC">Credential issued</div>
    <div style="font:500 24px/1.25 ${SANS};letter-spacing:-.01em;color:#FFFFFF;margin:12px auto 0;max-width:440px">${esc(x.b)}</div></td></tr>`;
  return {
    subject: "Your credential: " + x.b,
    html: layout({
      title: "Your credential: " + x.b,
      preheader: `${x.b}, issued to ${x.n} by Blackfield Partners.`,
      hero,
      body: h1(`Congratulations, <span style="color:${C.accent}">${first(x.n)}.</span>`) +
        p("Blackfield Partners has issued you a digital credential. Anyone can confirm it is genuine from its verification page.") +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px"><tr>
          <td class="stack" width="34%" style="padding:0 6px 0 0;vertical-align:top">${tile("Issued to", esc(x.n))}</td>
          <td class="stack" width="33%" style="padding:0 6px;vertical-align:top">${tile("Date", esc(fmtDate(x.d)))}</td>
          <td class="stack" width="33%" style="padding:0 0 0 6px;vertical-align:top">${tile("Status", "● Valid", true)}</td></tr></table>` +
        (x.x ? p(esc(x.x), 14) : "") +
        `<div>${button(verifyUrl, "View and verify", true)}${button(linkedInUrl, "Add to LinkedIn", false)}</div>` +
        `<div style="font:400 12px/1.5 ${SANS};letter-spacing:.06em;color:${C.muted};margin-top:8px">Credential ID ${esc(x.id)} · You can download the badge image from the verification page.</div>`,
      footer: "You received this because Blackfield Partners issued a credential to this address. If it was not meant for you, ignore this email.",
    }),
  };
}

function notice(kind, d) {
  const isBadge = kind === "badge";
  return {
    subject: (isBadge ? "Badge issued: " : "New assessment: ") + d.name,
    html: layout({
      title: isBadge ? "Badge issued" : "New assessment",
      preheader: isBadge ? `${d.badge} was issued to ${d.name}.` : `${d.name} completed the ${d.test}.`,
      body: pill(isBadge ? "● Badge issued" : "● New submission") + `<div style="height:18px"></div>` +
        h1(isBadge ? `Badge issued to <span style="color:${C.accent}">${esc(d.name)}</span>` : `New submission from <span style="color:${C.accent}">${esc(d.name)}</span>`) +
        panel(isBadge
          ? [["Badge", d.badge], ["Recipient", d.name], ["Email", d.email || "None given"], ["Credential ID", d.id], ["Issued by", d.by]]
          : [["Test", d.test], ["Name", d.name], ["Organization", d.org], ["Department", d.department], ["Flags", String(d.flags)], ["Taker email", d.email || "None given"], ["Reference", d.id]]) +
        `<div>${button(d.link, isBadge ? "Open verification page" : "Open report", true)}</div>`,
      footer: "Admin notice from the Blackfield Partners demo portal.",
    }),
  };
}
// --- templates end ---

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return { "Access-Control-Allow-Origin": allow, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
}
function reply(origin: string | null, status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}
async function send(to: string, mail: { subject: string; html: string }) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + Deno.env.get("RESEND_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("MAIL_FROM") || "Blackfield Partners <noreply@blackfieldpartners.com>", to: [to], reply_to: Deno.env.get("REPLY_TO") || Deno.env.get("NOTIFY_EMAIL") || undefined, subject: mail.subject, html: mail.html }),
  });
  if (!r.ok) throw new Error("Resend: " + (await r.text()).slice(0, 200));
}
function linkedIn(x: Record<string, string>, url: string) {
  const d = new Date(x.d + "T12:00:00+08:00");
  return "https://www.linkedin.com/profile/add?" + new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: x.b, organizationName: x.i || "Blackfield Partners",
    issueYear: String(d.getFullYear()), issueMonth: String(d.getMonth() + 1), certUrl: url, certId: x.id }).toString();
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "Use POST." });
  if (!Deno.env.get("RESEND_API_KEY")) return reply(origin, 503, { error: "Email is not set up yet." });

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply(origin, 400, { error: "Bad request." }); }
  const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const admin = Deno.env.get("NOTIFY_EMAIL");
  const sent: string[] = [];

  try {
    if (input.kind === "result") {
      const id = String(input.result_id || "").slice(0, 40);
      // Claim the result: only once, and only right after it was submitted.
      const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data: r, error: dbErr } = await service.from("results").update({ emailed_at: new Date().toISOString() })
        .eq("id", id).is("emailed_at", null).gte("created_at", since)
        .select("id,test,name,org,department,email,flags,created_at").maybeSingle();
      if (dbErr) return reply(origin, 500, { error: "Database: " + dbErr.message });
      if (!r) return reply(origin, 404, { error: "Nothing to send." });
      if (r.email) { await send(r.email, resultReceipt(r)); sent.push("taker"); }
      if (admin) {
        await send(admin, notice("result", { ...r, test: (TESTS as Record<string, { title: string }>)[r.test]?.title || r.test,
          flags: (r.flags || []).length, link: PORTAL + "report/?id=" + encodeURIComponent(r.id) }));
        sent.push("admin");
      }
      return reply(origin, 200, { sent });
    }

    if (input.kind === "badge") {
      const auth = req.headers.get("Authorization") ?? "";
      const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const ok = await user.rpc("is_admin");
      if (ok.error || ok.data !== true) return reply(origin, 403, { error: "Only admins signed in with two-factor can send badges." });
      const id = String(input.badge_id || "").slice(0, 40);
      const { data: b, error: dbErr } = await service.from("badges").update({ emailed_at: new Date().toISOString() })
        .eq("id", id).is("emailed_at", null).is("revoked_at", null).select("id,token,payload,email,issued_by").maybeSingle();
      if (dbErr) return reply(origin, 500, { error: "Database: " + dbErr.message });
      if (!b) return reply(origin, 404, { error: "This badge was already emailed, or it was revoked." });
      const url = PORTAL + "verify/?c=" + b.token;
      if (b.email) {
        try { await send(b.email, badgeEmail(b, url, linkedIn(b.payload, url))); }
        catch (e) { await service.from("badges").update({ emailed_at: null }).eq("id", b.id); throw e; } // so it can be retried
        sent.push("recipient");
      }
      if (admin) {
        const by = await service.from("admins").select("email").eq("user_id", b.issued_by).maybeSingle();
        await send(admin, notice("badge", { name: b.payload.n, badge: b.payload.b, email: b.email, id: b.id, by: by.data?.email || "An admin", link: url }));
        sent.push("admin");
      }
      return reply(origin, 200, { sent });
    }
  } catch (e) {
    return reply(origin, 502, { error: (e as Error).message });
  }
  return reply(origin, 400, { error: "Unknown kind." });
});
