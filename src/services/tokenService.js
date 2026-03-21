import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";
import { hashToken, randomToken } from "../utils/crypto.js";

export function signAccessToken(context) {
  return jwt.sign(
    {
      sub: context.userId,
      email: context.email,
      tenantId: context.tenantId,
      tenantSlug: context.tenantSlug,
      roles: context.roles,
      permissions: context.permissions,
      groups: context.groups,
      displayName: context.displayName
    },
    env.JWT_ACCESS_SECRET,
    {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      jwtid: crypto.randomUUID()
    }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE
  });
}

export async function issueRefreshToken({ userId, userAgent, ipAddress }) {
  const rawToken = randomToken(48);
  const tokenHash = hashToken(rawToken, env.REFRESH_TOKEN_SECRET);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);

  const record = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      userAgent,
      ipAddress
    }
  });

  return {
    refreshToken: rawToken,
    refreshTokenId: record.id,
    refreshTokenExpiresAt: expiresAt
  };
}

export async function rotateRefreshToken({ refreshToken, userAgent, ipAddress }) {
  const tokenHash = hashToken(refreshToken, env.REFRESH_TOKEN_SECRET);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true }
  });

  if (!existing || existing.revokedAt || existing.expiresAt <= new Date() || !existing.user.isActive) {
    const error = new Error("Refresh token is invalid or expired");
    error.statusCode = 401;
    throw error;
  }

  const nextRawToken = randomToken(48);
  const nextHash = hashToken(nextRawToken, env.REFRESH_TOKEN_SECRET);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);

  const nextRecord = await prisma.$transaction(async (tx) => {
    const created = await tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: nextHash,
        expiresAt,
        userAgent,
        ipAddress
      }
    });

    await tx.refreshToken.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        replacedById: created.id
      }
    });

    return created;
  });

  return {
    userId: existing.userId,
    refreshToken: nextRawToken,
    refreshTokenId: nextRecord.id,
    refreshTokenExpiresAt: expiresAt
  };
}

export async function revokeRefreshToken(refreshToken) {
  const tokenHash = hashToken(refreshToken, env.REFRESH_TOKEN_SECRET);
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!existing || existing.revokedAt) {
    return false;
  }

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() }
  });

  return true;
}

export async function revokeAllRefreshTokensForUser(userId) {
  const result = await prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null
    },
    data: { revokedAt: new Date() }
  });

  return result.count;
}
