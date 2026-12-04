const { listContacts, saveContacts, deleteContact, safeEqual } = require("./_lib");

// Used by the CRM page. Protected by CRM_PASSWORD (header x-crm-password).
module.exports = async (req, res) => {
  const pw = process.env.CRM_PASSWORD;
  if (!pw || !safeEqual(req.headers["x-crm-password"], pw)) return res.status(401).json({ error: "unauthorized" });
  try {
    if (req.method === "GET") return res.status(200).json({ contacts: await listContacts() });
    if (req.method === "PUT") {
      let b = req.body;
      if (typeof b === "string") b = JSON.parse(b);
      const list = (Array.isArray(b) ? b : [b]).filter((c) => c && typeof c.id === "string");
      await saveContacts(list);
      return res.status(200).json({ ok: true, saved: list.length });
    }
    if (req.method === "DELETE") {
      if (!req.query.id) return res.status(400).json({ error: "id required" });
      await deleteContact(String(req.query.id));
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: String(e.message || e) });
  }
};
