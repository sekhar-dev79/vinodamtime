# Deployment Guide — VinodamTime

## 100% Free Multi-City Stack (Hyderabad / Bangalore / Vizag on Mobile Data)

Total cost: **\$0.00/month** (no credit card required). Uses HTTPS + WSS WebSockets over port 443 so players on **Jio, Airtel, Vi, and broadband Wi-Fi** never hit WebRTC NAT blocks.

1. **Frontend (Already Live — \$0):** Vercel Hobby (`https://vinodamtime.vercel.app`), auto-deployed from `sekhar-dev79/vinodamtime`.
2. **Database (\$0 Free Tier):** MongoDB Atlas **M0 Free** cluster in **AWS Mumbai (`ap-south-1`)** for lowest latency across India (built-in replica set for atomic coin transactions).
   - Create DB user → Network Access: allow `0.0.0.0/0` → copy `mongodb+srv://...` URI.
3. **Real-Time Server (\$0 Free Tier):** Render Free Web Service in **Singapore** (defined in `render.yaml`).
   - Connect `sekhar-dev79/vinodamtime` via **New → Blueprint**.
   - Paste `MONGODB_URI` when prompted and deploy.
   - Verify `https://<your-render-url>/api/v1/health` returns `{"ok":true,...}`.
4. **Link Frontend → Backend:** In Vercel (`vinodamtime` → Settings → Environment Variables), add:
   - `VITE_API_URL=https://<your-render-url>/api/v1`
   - `VITE_SOCKET_URL=https://<your-render-url>`
   - Trigger a production **Redeploy**.
5. **Optional Zero-Sleep Keep-Alive (\$0):** Add a free **UptimeRobot** HTTP monitor pinging `https://<your-render-url>/api/v1/health` every 10 minutes (1 service fits inside Render's 750 free hours/month).

---

## Recommended Initial Architecture (Cost-Effective Single Instance)

- **Frontend (`apps/web`):** Static build (`dist/`) served via CDN/static host (HTTPS mandatory) or Nginx/Caddy with SPA fallback and `sw.js` served with `Cache-Control: no-cache`.
- **Backend (`apps/server`):** Persistent Node.js 22 container/process supporting long-lived WebSockets (do **not** deploy Socket.IO backend to stateless short-timeout serverless functions).
- **Database:** Managed MongoDB 7+ Atlas replica set (M0/M10+) or self-hosted single-node replica set with automated backups.
- **Domain:** `vinodamtime.com` (web), `api.vinodamtime.com` (server), `admin.vinodamtime.com` (admin, optionally IP/SSO restricted).

## Production Environment Requirements

- `NODE_ENV=production`
- `STORAGE_MODE=mongo` (`memory` is strictly blocked in production)
- `MONGODB_URI=mongodb+srv://...` (replica set required for transactions)
- `CORS_ORIGINS=https://vinodamtime.com,https://admin.vinodamtime.com`
- `SESSION_COOKIE_SECURE=true`
- `ADMIN_USERNAMES`: usernames that may open `/admin`, with commas between them. Create the account first; the name is then closed to sign-ups.
- Optional: `REDIS_URL`

## Docker Compose (Local Replica Set)

```bash
docker compose up --build
```

The provided `docker-compose.yml` configures MongoDB 7 as a single-node replica set (`rs0`) via `infrastructure/mongo-init.js` so real transactions work locally.

## Scaling to Multiple Backend Instances

1. Provision Redis and set `REDIS_URL`.
2. Enable `@socket.io/redis-adapter` on Socket.IO server startup.
3. Configure load balancer WebSocket affinity (sticky sessions) or WebSocket-only transport.
4. Move Jaldi Five auto-call timer ownership to a Redis lease lock (`SET game:{id}:timer <instanceId> NX PX <ttl>`) so only one instance ticks per game.
5. Implement startup recovery scan for games left `IN_PROGRESS` on unexpected crash (resume paused or cancel + refund per policy).

## Graceful Shutdown

Server handles `SIGTERM`/`SIGINT`: clears active auto-call intervals, stops accepting new connections, closes Socket.IO cleanly, disconnects Mongoose, and exits within 10s.
