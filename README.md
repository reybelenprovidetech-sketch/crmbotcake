# Botcake CRM (Vercel)

Static CRM (`index.html`) + two serverless functions:
- `POST /api/botcake`  - Botcake sends leads here (header `x-webhook-secret`)
- `/api/contacts`      - used by the CRM page (header `x-crm-password`)

## Deploy
1. Push this folder to a GitHub repo.
2. Vercel -> Add New -> Project -> import the repo -> Deploy.
3. In the project: **Storage -> Marketplace -> Upstash Redis -> Create/Connect** (free plan). This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
4. **Settings -> Environment Variables**, add:
   - `WEBHOOK_SECRET` = a long random string (for Botcake)
   - `CRM_PASSWORD`    = the password you will type into the CRM
5. **Redeploy** (Deployments -> ... -> Redeploy) so the variables take effect.
6. Open your site, enter the password.

## Botcake
In your lead-collection flow add an HTTP request / webhook action:
- Method: POST
- URL: `https://YOUR-APP.vercel.app/api/botcake`
- Headers: `x-webhook-secret: <WEBHOOK_SECRET>` and `content-type: application/json`
- Body:
```json
{
  "user_id": "{{user_id}}",
  "platform": "messenger",
  "full_name": "{{full_name}}",
  "email": "{{email}}",
  "phone": "{{phone}}",
  "tags": ["botcake-lead"],
  "notes": "{{last_message}}"
}
```
Use your own variable names from Botcake. Extra fields you add are saved into Notes.

## Test without Botcake
```
curl -X POST https://YOUR-APP.vercel.app/api/botcake \
  -H "x-webhook-secret: YOUR_SECRET" -H "content-type: application/json" \
  -d '{"user_id":"t1","full_name":"Test User","phone":"09171234567"}'
```

## Troubleshooting
- **"Offline: 404" / "API not found"** - Vercel is not serving `api/`. In Vercel -> Settings -> General, set **Root Directory** to the folder that holds both `index.html` and `api/`, then redeploy.
- **"Offline: Database not connected"** - connect Upstash Redis in the Vercel project and redeploy.
- **"Locked"** - wrong `CRM_PASSWORD`; clear the saved password by running `localStorage.removeItem("botcake-crm:pw")` in the browser console.
- Open **Connect -> Run connection test** in the CRM to see exactly which part is missing.
