const { upsertLead, safeEqual } = require("./_lib");

// Botcake -> CRM. POST JSON with header: x-webhook-secret
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || !safeEqual(req.headers["x-webhook-secret"], secret)) return res.status(401).json({ error: "bad secret" });
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body);
    if (!body || typeof body !== "object") return res.status(400).json({ error: "JSON body required" });
    const out = await upsertLead(body);
    return res.status(200).json({ ok: true, ...out });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: String(e.message || e) });
  }
};
