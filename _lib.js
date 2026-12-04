const crypto = require("crypto");
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const HASH = "botcake-crm:contacts";
const STAGES = ["New", "Contacted", "Qualified", "Won", "Lost"];

async function cmd(...args) {
  if (!URL_ || !TOK) throw new Error("Database not connected (missing KV_REST_API_URL / KV_REST_API_TOKEN)");
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOK}` }, body: JSON.stringify(args) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

async function listContacts() {
  const flat = (await cmd("HGETALL", HASH)) || [];
  const out = [];
  for (let i = 1; i < flat.length; i += 2) { try { out.push(JSON.parse(flat[i])); } catch (e) {} }
  return out;
}

async function saveContacts(list) {
  if (!list.length) return;
  const args = [];
  for (const c of list) args.push(c.id, JSON.stringify(c));
  await cmd("HSET", HASH, ...args);
}

const deleteContact = (id) => cmd("HDEL", HASH, id);

function safeEqual(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const splitTags = (s) => [...new Set((Array.isArray(s) ? s.join(",") : String(s || "")).split(/[,;|]/).map((t) => t.trim()).filter(Boolean))];
function normPhone(p) {
  const d = String(p || "").replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d[0] === "+") return d;
  if (d.startsWith("09") && d.length === 11) return "+63" + d.slice(1);
  return d;
}
// Botcake sends the literal "{{variable}}" when a field is empty: treat as blank
const clean = (v) => { v = v == null ? "" : String(v).trim(); return /^\{\{.*\}\}$/.test(v) ? "" : v; };

function mapLead(b) {
  const g = (...k) => { for (const x of k) { const v = clean(b[x]); if (v) return v; } return ""; };
  const known = new Set(["user_id", "psid", "subscriber_id", "id", "full_name", "name", "first_name", "last_name", "email", "phone", "platform", "channel", "tags", "stage", "notes", "last_message"]);
  const extra = Object.entries(b).filter(([k, v]) => !known.has(k) && typeof v !== "object" && clean(v)).map(([k, v]) => `${k}: ${clean(v)}`);
  const name = g("full_name", "name") || [g("first_name"), g("last_name")].filter(Boolean).join(" ");
  const stage = STAGES.find((s) => s.toLowerCase() === g("stage").toLowerCase()) || "";
  return {
    botcake_id: g("user_id", "psid", "subscriber_id", "id"), name, email: g("email").toLowerCase(), phone: normPhone(g("phone")),
    platform: g("platform", "channel"), tags: splitTags(b.tags), stage,
    notes: [g("notes", "last_message"), ...extra].filter(Boolean).join("\n"),
  };
}

async function upsertLead(body) {
  const n = mapLead(body);
  if (!n.botcake_id && !n.email && !n.phone && !n.name) return { skipped: true };
  const all = await listContacts();
  const ex = all.find((c) => (n.botcake_id && c.botcake_id === n.botcake_id) || (n.email && c.email === n.email) || (n.phone && c.phone === n.phone));
  const now = Date.now();
  let c;
  if (ex) {
    c = { ...ex };
    for (const k of ["botcake_id", "name", "email", "phone", "platform"]) if (n[k]) c[k] = n[k];
    c.tags = [...new Set([...(ex.tags || []), ...n.tags])];
    if (n.stage) c.stage = n.stage;
    if (n.notes && !(ex.notes || "").includes(n.notes)) c.notes = [ex.notes, n.notes].filter(Boolean).join("\n");
    c.updated = now;
    c.activity = [...(ex.activity || []), { t: now, type: "botcake", text: "Updated from Botcake" }].slice(-100);
  } else {
    c = { id: "c" + now.toString(36) + Math.random().toString(36).slice(2, 6), created: now, updated: now, ...n, stage: n.stage || "New", activity: [{ t: now, type: "botcake", text: "Lead captured from Botcake" }] };
  }
  await saveContacts([c]);
  return { id: c.id, created: !ex };
}

module.exports = { cmd, listContacts, saveContacts, deleteContact, upsertLead, safeEqual };
