import { prisma } from "../lib/prisma.js";

export async function writeAuditLog({ tenantId = null, actorUserId = null, actorType, action, entityType, entityId = null, metadata = null }) {
  return prisma.auditLog.create({
    data: {
      tenantId,
      actorUserId,
      actorType,
      action,
      entityType,
      entityId,
      metadata
    }
  });
}
