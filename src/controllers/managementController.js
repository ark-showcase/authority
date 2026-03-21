import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { writeAuditLog } from "../services/auditService.js";

const tenantSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().max(500).optional()
});

const groupSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().max(500).optional(),
  roleSlugs: z.array(z.string().min(2)).default([])
});

const roleSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().max(500).optional(),
  permissionKeys: z.array(z.string().regex(/^[a-z0-9_-]+:[a-z0-9_-]+$/i)).default([])
});

export const listTenants = asyncHandler(async (req, res) => {
  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: {
        select: {
          users: true,
          groups: true,
          roles: true,
          permissions: true
        }
      }
    }
  });

  return res.json({ tenants });
});

export const createTenant = asyncHandler(async (req, res) => {
  const payload = tenantSchema.parse(req.body);

  try {
    const tenant = await prisma.tenant.create({ data: payload });
    await writeAuditLog({
      tenantId: tenant.id,
      actorUserId: req.user.userId,
      actorType: "USER",
      action: "tenant.create",
      entityType: "tenant",
      entityId: tenant.id,
      metadata: payload
    });
    return res.status(201).json({ tenant });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ error: "Tenant slug already exists" });
    }
    throw error;
  }
});

export const listTenantIam = asyncHandler(async (req, res) => {
  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { slug: req.params.tenantSlug },
    include: {
      groups: {
        include: {
          roles: {
            include: {
              role: true
            }
          }
        }
      },
      roles: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      },
      permissions: true,
      users: {
        select: {
          id: true,
          email: true,
          displayName: true,
          isActive: true,
          createdAt: true
        }
      }
    }
  });

  return res.json({ tenant });
});

export const createGroup = asyncHandler(async (req, res) => {
  const payload = groupSchema.parse(req.body);
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: req.params.tenantSlug } });
  const roles = payload.roleSlugs.length
    ? await prisma.role.findMany({ where: { tenantId: tenant.id, slug: { in: payload.roleSlugs } } })
    : [];

  if (roles.length !== payload.roleSlugs.length) {
    return res.status(400).json({ error: "One or more roles are missing for this tenant" });
  }

  const group = await prisma.group.create({
    data: {
      tenantId: tenant.id,
      slug: payload.slug,
      name: payload.name,
      description: payload.description,
      roles: {
        create: roles.map((role) => ({ roleId: role.id }))
      }
    },
    include: {
      roles: {
        include: {
          role: true
        }
      }
    }
  });

  await writeAuditLog({
    tenantId: tenant.id,
    actorUserId: req.user.userId,
    actorType: "USER",
    action: "group.create",
    entityType: "group",
    entityId: group.id,
    metadata: payload
  });

  return res.status(201).json({ group });
});

export const createRole = asyncHandler(async (req, res) => {
  const payload = roleSchema.parse(req.body);
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: req.params.tenantSlug } });
  const permissionParts = payload.permissionKeys.map((key) => {
    const [resource, action] = key.split(":");
    return { resource, action };
  });

  const permissions = permissionParts.length
    ? await prisma.permission.findMany({
        where: {
          tenantId: tenant.id,
          OR: permissionParts
        }
      })
    : [];

  if (permissions.length !== permissionParts.length) {
    return res.status(400).json({ error: "One or more permissions are missing for this tenant" });
  }

  const role = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      slug: payload.slug,
      name: payload.name,
      description: payload.description,
      permissions: {
        create: permissions.map((permission) => ({ permissionId: permission.id }))
      }
    },
    include: {
      permissions: {
        include: {
          permission: true
        }
      }
    }
  });

  await writeAuditLog({
    tenantId: tenant.id,
    actorUserId: req.user.userId,
    actorType: "USER",
    action: "role.create",
    entityType: "role",
    entityId: role.id,
    metadata: payload
  });

  return res.status(201).json({ role });
});
