const { cmd, safeEqual } = require("./_lib");

// Public connection check. Reports only yes/no, never values.
module.exports = async (req, res) => {
  const env = {
    webhook_secret: !!process.env.WEBHOOK_SECRET,
    crm_password: !!process.env.CRM_PASSWORD,
    db_url: !!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL),
    db_token: !!(process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN),
  };
  let db = "not configured";
  if (env.db_url && env.db_token) { try { await cmd("PING"); db = "ok"; } catch (e) { db = "error: " + e.message; } }
  res.status(200).json({ ok: true, env, db });
};
