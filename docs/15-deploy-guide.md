# 15 · Deploy Guide: Vercel (web) + Render (API) + Supabase (DB)

Do these steps in order. Everything the repo can prepare is already done: [`render.yaml`](../render.yaml) describes the API service, and [`web/vercel.json`](../web/vercel.json) holds the web headers, SPA rewrite and Content-Security-Policy. UI labels on the three sites change now and then, so if a button is named slightly differently, pick the closest match.

| | Service | Plan | Cost |
|---|---|---|---|
| Frontend | Vercel | Hobby | $0 |
| Backend | Render | **Starter** | **$7 / month** |
| Database | Supabase | Free | $0 |

> **Do not use Render's Free plan for the API.** A free web service spins down after 15 minutes without inbound traffic and takes about a minute to wake. The `demo` match would stop, every WebSocket would drop, and the grader's 50-client test could hit a sleeping server. The brief requires the demo to keep running until Jan 31. Starter is the cheapest plan that never sleeps. Total until Jan 31 is about $10.

**Order matters** because the API needs the web URL (CORS) and the web needs the API URL:

```mermaid
flowchart LR
  A[1 Supabase<br/>create project] --> B[2 Render<br/>deploy API]
  B -->|API URL| C[3 Vercel<br/>deploy web]
  C -->|web URL| D[4 Render<br/>set CORS_ORIGINS]
  D --> E[5 Verify in incognito]
  E --> F[6 UptimeRobot]
```

---

## 0. Before you start

- GitHub repo `Sahilgupta2175/Krikbuzz` with `main` pushed (done).
- A card for Render Starter.
- A password manager open. You will generate one database password and keep it there. **Never paste it into chat or the repo.**

---

## 1. Supabase: create the database project

The code does not use the database yet. Create it now so connectivity is proven before the data features land.

1. Go to <https://supabase.com/dashboard> → **New project**.
2. Fill in:

   | Field | Value |
   |---|---|
   | Organization | your personal org |
   | Project name | `krikbuzz` |
   | Database password | click **Generate a password** → **save it in your password manager** |
   | Region | **Southeast Asia (Singapore)**, the same area as the Render API |
   | Plan | Free |

3. Click **Create new project** and wait about 2 minutes.
4. Click **Connect** at the top of the project page → **Session pooler** → copy the connection string. It looks like:

   `postgresql://postgres.<project-ref>:[YOUR-PASSWORD]@aws-<n>-<region>.pooler.supabase.com:5432/postgres`

5. Save that string in your password manager (with your real password filled in). It becomes `DATABASE_URL` later.

**Why the Session pooler, not "Direct connection":** the direct host (`db.<ref>.supabase.co`) is IPv6 by default, while Supabase's shared pooler works over IPv4. Using the pooler therefore works wherever the API runs, with no network guesswork. The Session pooler on port 5432 also supports the long-lived connections and prepared statements our `pg` driver uses. Do not use the Transaction pooler (port 6543) for this app.

---

## 2. Render: deploy the API (Blueprint)

1. Go to <https://dashboard.render.com> → sign up or log in with **GitHub**.
2. **New +** → **Blueprint**.
3. Connect the `Sahilgupta2175/Krikbuzz` repository (grant Render access to it when asked). Branch: `main`.
4. Render reads [`render.yaml`](../render.yaml) and shows one service, `krikbuzz-api`. Check it says:

   | Setting | Expected |
   |---|---|
   | Type | Web Service |
   | Region | **Singapore** |
   | Plan | **Starter** |
   | Root directory | `api` |
   | Build command | `npm ci --include=dev && npm run build` |
   | Start command | `npm start` |
   | Health check path | `/api/health` |

5. It asks you to fill in **`CORS_ORIGINS`** (it has no value in the file on purpose). You don't have the web URL yet, so type `http://localhost:5173` for now. You will change it in step 4.
6. Add your payment method if asked, then **Deploy Blueprint**.
7. Open the service → watch **Logs**. Wait for the build to finish and a line like `api listening`.
   - The build log should show **Node 24.x**.
8. Copy the service URL shown under the service name, e.g. `https://krikbuzz-api.onrender.com`. (If the name was taken, Render adds a suffix. Use the URL it actually shows.)
9. Check it from PowerShell (replace the URL):

   ```powershell
   curl.exe -i https://krikbuzz-api.onrender.com/api/health
   ```

   Expected: `HTTP/1.1 200 OK` and body `{"status":"ok"}`.

> The first deploy can take 3–5 minutes. If the build fails, open the log, find the first red error and see §7.

---

## 3. Vercel: deploy the web app

1. Go to <https://vercel.com/new> → log in with **GitHub** → **Import** `Sahilgupta2175/Krikbuzz`.
2. Configure the project:

   | Field | Value |
   |---|---|
   | Project name | `krikbuzz` (your URL becomes `krikbuzz.vercel.app` if free) |
   | Framework Preset | **Vite** (auto-detected) |
   | **Root Directory** | **`web`** (click **Edit**, choose the `web` folder) |
   | Build command | leave default (`npm run build`) |
   | Output directory | leave default (`dist`) |

3. Open **Environment Variables** and add these two (use your real Render URL; note `https` and `wss`):

   | Name | Value |
   |---|---|
   | `VITE_API_URL` | `https://krikbuzz-api.onrender.com` |
   | `VITE_WS_URL` | `wss://krikbuzz-api.onrender.com/ws` |

   These values are public (they are baked into the browser bundle). Never put a secret in a `VITE_` variable.
4. **Deploy**. When it finishes, copy the **production domain**, e.g. `https://krikbuzz.vercel.app`.

> `VITE_*` values are read at **build** time. If you change them later, you must **redeploy** the project for the change to take effect.

---

## 4. Render: allow the web origin (CORS)

The API only answers browsers from origins on its allow-list.

1. Render → `krikbuzz-api` → **Environment**.
2. Edit **`CORS_ORIGINS`** and set it to your exact Vercel production URL:

   ```
   https://krikbuzz.vercel.app
   ```

   - No trailing slash. It must match the address bar exactly.
   - To also allow local development, separate with a comma: `https://krikbuzz.vercel.app,http://localhost:5173`
3. **Save changes**. Render redeploys automatically (about a minute).

---

## 5. Verify the live link (incognito)

The brief requires the link to work in an incognito window.

1. Open a new **incognito/private window** → your Vercel URL.
2. You should see the Krikbuzz page with **"Live service is online"** (green dot).
3. Run the same checks from PowerShell:

   ```powershell
   curl.exe -s https://krikbuzz-api.onrender.com/api/health
   curl.exe -s -i -H "Origin: https://krikbuzz.vercel.app" https://krikbuzz-api.onrender.com/api/health | Select-String -Pattern "HTTP/|access-control-allow-origin"
   curl.exe -s -i -H "Origin: https://evil.example" https://krikbuzz-api.onrender.com/api/health | Select-String -Pattern "HTTP/|access-control-allow-origin"
   ```

   | Check | Expected |
   |---|---|
   | Health body | `{"status":"ok"}` |
   | With your Vercel origin | `access-control-allow-origin: https://krikbuzz.vercel.app` |
   | With a foreign origin | **no** `access-control-allow-origin` header |

4. Browser DevTools → **Console**: no red CSP or CORS errors.
5. Wait 20 minutes, reload: the API must still answer instantly. (This confirms Starter is not sleeping.)

---

## 6. UptimeRobot: keep an eye on it until Jan 31

1. <https://uptimerobot.com> → sign up (free).
2. **Add New Monitor**:

   | Monitor | Type | URL | Interval |
   |---|---|---|---|
   | API health | HTTP(s) | `https://krikbuzz-api.onrender.com/api/health` | 5 min |
   | Web | HTTP(s) | `https://krikbuzz.vercel.app` | 5 min |

3. Set your email as the alert contact.

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Render build: `tsc: not found` | dev dependencies skipped | The build command must be `npm ci --include=dev && npm run build` (already in `render.yaml`) |
| Render: "no open ports detected" | App listening on a different port | Our app reads `PORT`, which Render sets. Don't hard-code a port. |
| Render deploy stuck "waiting for health check" | `/api/health` not returning 200 | Check Logs. Test the URL in the browser. |
| Page shows "We can't reach the live service" | Wrong `VITE_API_URL`, API down, or CORS | DevTools → Network → click the `health` request. CORS error → fix `CORS_ORIGINS`. Wrong host → fix `VITE_API_URL` and **redeploy** Vercel. |
| Browser: "blocked by CORS policy" | `CORS_ORIGINS` doesn't match exactly | Match scheme and host exactly, with no trailing slash, then wait for the redeploy |
| Browser: "violates Content-Security-Policy" | API host is not `*.onrender.com` | Edit `connect-src` in `web/vercel.json` to your real API host |
| 404 when reloading `/match/demo` on Vercel | SPA rewrite missing | `web/vercel.json` has the rewrite. Confirm Root Directory is `web`. |
| Vercel build can't find `package.json` | Root Directory not set | Project Settings → General → Root Directory = `web` |
| Supabase `ENETUNREACH` / IPv6 error (later) | Using the direct host | Use the **Session pooler** string |
| API cold after a quiet period | Free plan in use | Change the service plan to **Starter** (Render → Settings → Instance Type) |

---

## 8. After deploying: update the repo

On a branch, in the usual flow, put the real URLs in [README.md](../README.md) (**Live links** table) and keep a note of the last known-good deploy. Never commit `DATABASE_URL`, `JWT_SECRET` or any API key.

## 9. Environment variables, at a glance

| Where | Name | Value | Secret? |
|---|---|---|---|
| Render | `NODE_VERSION` | `24` | no (in `render.yaml`) |
| Render | `NODE_ENV` | `production` | no (in `render.yaml`) |
| Render | `LOG_LEVEL` | `info` | no (in `render.yaml`) |
| Render | `CORS_ORIGINS` | your Vercel URL | no (typed in when creating the Blueprint) |
| Render | `DATABASE_URL` | Supabase **Session pooler** string | **yes, add when the database feature ships** |
| Render | `JWT_SECRET`, `SEED_*_PASSWORD`, `LLM_*` | see [14 §3](14-deployment-operations.md#3-environment-variables) | **yes, added with their features** |
| Vercel | `VITE_API_URL` | Render API URL | no (public) |
| Vercel | `VITE_WS_URL` | `wss://<api-host>/ws` | no (public) |

Redeploying after adding secrets: Render redeploys automatically when you save environment changes.

## 10. Rollback

- **Render:** service → **Events** → find the last good deploy → **Rollback**.
- **Vercel:** project → **Deployments** → open the last good one → **Promote to Production**.
