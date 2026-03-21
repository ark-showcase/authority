import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { writeAuditLog } from "../services/auditService.js";
import { signAccessToken, issueRefreshToken, revokeAllRefreshTokensForUser, revokeRefreshToken, rotateRefreshToken } from "../services/tokenService.js";
import { createUser, getAuthorizationContext, resolveTenantBySlug, verifyUserCredentials } from "../services/userService.js";

const registerSchema = z.object({
  tenantSlug: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(12),
  displayName: z.string().min(1).max(120).optional(),
  groupSlugs: z.array(z.string().min(2)).default([]),
  roleSlugs: z.array(z.string().min(2)).default([])
});

const loginSchema = z.object({
  tenantSlug: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(12)
});

const refreshSchema = z.object({
  refreshToken: z.string().min(20)
});

const revokeSchema = z.object({
  refreshToken: z.string().min(20).optional(),
  revokeAll: z.boolean().optional().default(false)
});

function authResponse(context, tokenBundle) {
  return {
    user: {
      id: context.userId,
      email: context.email,
      displayName: context.displayName,
      tenantId: context.tenantId,
      tenantSlug: context.tenantSlug,
      roles: context.roles,
      groups: context.groups,
      permissions: context.permissions
    },
    accessToken: tokenBundle.accessToken,
    refreshToken: tokenBundle.refreshToken,
    refreshTokenExpiresAt: tokenBundle.refreshTokenExpiresAt
  };
}

export const register = asyncHandler(async (req, res) => {
  const payload = registerSchema.parse(req.body);
  const tenant = await resolveTenantBySlug(payload.tenantSlug);
  const user = await createUser({
    tenantId: tenant.id,
    email: payload.email,
    password: payload.password,
    displayName: payload.displayName,
    groupSlugs: payload.groupSlugs,
    roleSlugs: payload.roleSlugs
  });

  const context = await getAuthorizationContext(user.id);
  const accessToken = signAccessToken(context);
  const refreshBundle = await issueRefreshToken({
    userId: user.id,
    userAgent: req.get("user-agent"),
    ipAddress: req.ip
  });

  await writeAuditLog({
    tenantId: tenant.id,
    actorUserId: user.id,
    actorType: "USER",
    action: "auth.register",
    entityType: "user",
    entityId: user.id,
    metadata: { email: user.email }
  });

  return res.status(201).json(authResponse(context, { accessToken, ...refreshBundle }));
});

export const login = asyncHandler(async (req, res) => {
  const payload = loginSchema.parse(req.body);
  const user = await verifyUserCredentials(payload);

  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const context = await getAuthorizationContext(user.id);
  const accessToken = signAccessToken(context);
  const refreshBundle = await issueRefreshToken({
    userId: user.id,
    userAgent: req.get("user-agent"),
    ipAddress: req.ip
  });

  await writeAuditLog({
    tenantId: context.tenantId,
    actorUserId: user.id,
    actorType: "USER",
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    metadata: { email: user.email }
  });

  return res.json(authResponse(context, { accessToken, ...refreshBundle }));
});

export const refresh = asyncHandler(async (req, res) => {
  const payload = refreshSchema.parse(req.body);
  const rotated = await rotateRefreshToken({
    refreshToken: payload.refreshToken,
    userAgent: req.get("user-agent"),
    ipAddress: req.ip
  });

  const context = await getAuthorizationContext(rotated.userId);
  const accessToken = signAccessToken(context);

  await writeAuditLog({
    tenantId: context.tenantId,
    actorUserId: rotated.userId,
    actorType: "USER",
    action: "auth.refresh",
    entityType: "refresh_token",
    entityId: rotated.refreshTokenId
  });

  return res.json(authResponse(context, { accessToken, ...rotated }));
});

export const logout = asyncHandler(async (req, res) => {
  const payload = revokeSchema.parse(req.body);

  if (payload.revokeAll) {
    const count = await revokeAllRefreshTokensForUser(req.user.userId);
    await writeAuditLog({
      tenantId: req.user.tenantId,
      actorUserId: req.user.userId,
      actorType: "USER",
      action: "auth.logout_all",
      entityType: "refresh_token",
      metadata: { count }
    });
    return res.json({ revoked: count });
  }

  if (!payload.refreshToken) {
    return res.status(400).json({ error: "refreshToken is required unless revokeAll is true" });
  }

  const revoked = await revokeRefreshToken(payload.refreshToken);
  await writeAuditLog({
    tenantId: req.user.tenantId,
    actorUserId: req.user.userId,
    actorType: "USER",
    action: "auth.logout",
    entityType: "refresh_token",
    metadata: { revoked }
  });

  return res.json({ revoked });
});

export const me = asyncHandler(async (req, res) => {
  return res.json({ user: req.user });
});
