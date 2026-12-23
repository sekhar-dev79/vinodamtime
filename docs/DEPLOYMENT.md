# Deployment Guide — VinodamTime

## Recommended Initial Architecture (Cost-Effective Single Instance)

- **Frontend (`apps/web` & `apps/admin`):** Static build (`dist/`) served via CDN/static host (HTTPS mandatory) or Nginx/Caddy with SPA fallback and `sw.js` served with `Cache-Control: no-cache`.
- **Backend (`apps/server`):** Persistent Node.js 22 container/process supporting long-lived WebSockets (do **not** deploy Socket.IO backend to stateless short-timeout serverless functions).
- **Database:** Managed MongoDB 7+ Atlas replica set (M0/M10+) or self-hosted single-node replica set with automated backups.
- **Domain:** `vinodamtime.com` (web), `api.vinodamtime.com` (server), `admin.vinodamtime.com` (admin, optionally IP/SSO restricted).

## Production Environment Requirements

- `NODE_ENV=production`
- `STORAGE_MODE=mongo` (`memory` is strictly blocked in production)
- `MONGODB_URI=mongodb+srv://...` (replica set required for transactions)
- `CORS_ORIGINS=https://vinodamtime.com,https://admin.vinodamtime.com`
- `SESSION_COOKIE_SECURE=true`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD_HASH` (or scrypt-hashed bootstrap credentials)
- Optional: `REDIS_URL`, `GOOGLE_CLIENT_ID`, `SMTP_URL`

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
