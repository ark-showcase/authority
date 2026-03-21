# Authority

Authority is a production-oriented authentication and authorization microservice built with Express, Prisma, PostgreSQL, and Redis.

## What is included
- PostgreSQL + Prisma data model for tenants, users, groups, roles, permissions, refresh tokens, and audit logs.
- Redis-backed distributed rate limiting.
- JWT access tokens plus database-backed refresh token rotation and revocation.
- Docker Compose stack that boots PostgreSQL, Redis, migrations, seed data, and the app together.

## Quick start
```bash
docker compose up --build
```

The API will be available at `http://localhost:4000`.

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
