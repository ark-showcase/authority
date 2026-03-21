# Authority

Authority is a production-oriented authentication and authorization microservice built with Express, Prisma, PostgreSQL, and Redis.

## What is included
- PostgreSQL + Prisma data model for tenants, users, groups, roles, permissions, refresh tokens, and audit logs.
- Prisma 7-compatible configuration via `prisma.config.ts` plus PostgreSQL driver adapter runtime wiring.
- Redis-backed distributed rate limiting.
- JWT access tokens plus database-backed refresh token rotation and revocation.
- Docker Compose stack that boots PostgreSQL, Redis, migrations, seed data, and the app together.

## Quick start
```bash
docker compose up --build
```

The API will be available at `http://localhost:4000`.

## Troubleshooting Docker/Prisma builds
If your Docker logs still show a step like `RUN npx prisma generate`, the build can still succeed with the current repo because the Prisma schema is now Prisma 7-compatible via `prisma.config.ts`. The current repo also uses the local pinned Prisma binary from `./node_modules/.bin/prisma` and installs OpenSSL in the image.

The current Docker image also runs `./scripts/docker-prisma-generate.sh` during build, which verifies that `prisma.config.ts` is present before generation and prints the Prisma CLI version being used.

To fully refresh onto the fixed setup:
```bash
git pull
docker compose down -v
docker builder prune -af
docker compose build --no-cache
docker compose up
```

If you prefer the legacy Compose command on Windows, the equivalent is:
```bash
docker-compose down -v
docker builder prune -af
docker-compose build --no-cache
docker-compose up
```

### Seeded bootstrap credentials
- Tenant slug: `platform`
- Email: `admin@authority.local`
- Password: `ChangeMeNow123!`

## Important endpoints
### Health
```bash
curl http://localhost:4000/health/live
curl http://localhost:4000/health/ready
```

### Login
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "tenantSlug": "platform",
    "email": "admin@authority.local",
    "password": "ChangeMeNow123!"
  }'
```

### Refresh token
```bash
curl -X POST http://localhost:4000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "<refresh-token>"}'
```

### Tenant IAM snapshot
```bash
curl http://localhost:4000/tenants/platform \
  -H "Authorization: Bearer <access-token>"
```
