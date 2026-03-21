import bcrypt from "bcryptjs";
import { MembershipSource, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { permissionKey, uniqueValues } from "../utils/permissions.js";

function validationError(message, details) {
  const error = new Error(message);
  error.statusCode = 400;
  error.details = details;
  return error;
}

export async function resolveTenantBySlug(slug) {
  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant || !tenant.isActive) {
    const error = new Error("Tenant not found or inactive");
    error.statusCode = 404;
    throw error;
  }
  return tenant;
}

export async function createUser({ tenantId, email, password, displayName, groupSlugs = [], roleSlugs = [] }) {
  const normalizedEmail = email.toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const groupRecords = groupSlugs.length
      ? await prisma.group.findMany({
          where: { tenantId, slug: { in: groupSlugs } },
          select: { id: true, slug: true }
        })
      : [];

    if (groupRecords.length !== groupSlugs.length) {
      throw validationError("One or more groups do not exist in the tenant", {
        requested: groupSlugs,
        found: groupRecords.map((group) => group.slug)
      });
    }

    const roleRecords = roleSlugs.length
      ? await prisma.role.findMany({
          where: { tenantId, slug: { in: roleSlugs } },
          select: { id: true, slug: true }
        })
      : [];

    if (roleRecords.length !== roleSlugs.length) {
      throw validationError("One or more roles do not exist in the tenant", {
        requested: roleSlugs,
        found: roleRecords.map((role) => role.slug)
      });
    }

    return await prisma.user.create({
      data: {
        tenantId,
        email: normalizedEmail,
        passwordHash,
        displayName,
        groupMemberships: {
          create: groupRecords.map((group) => ({ groupId: group.id }))
        },
        roleAssignments: {
          create: roleRecords.map((role) => ({ roleId: role.id, source: MembershipSource.DIRECT }))
        }
      },
      include: userProfileInclude
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = new Error("User already exists in tenant");
      duplicate.statusCode = 409;
      throw duplicate;
    }
    throw error;
  }
}

export async function verifyUserCredentials({ tenantSlug, email, password }) {
  const tenant = await resolveTenantBySlug(tenantSlug);
  const user = await prisma.user.findUnique({
    where: {
      tenantId_email: {
        tenantId: tenant.id,
        email: email.toLowerCase()
      }
    },
    include: userProfileInclude
  });

  if (!user || !user.isActive) {
    return null;
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return null;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() }
  });

  return user;
}

export async function getUserById(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: userProfileInclude
  });
}

export async function getAuthorizationContext(userId) {
  const user = await getUserById(userId);
  if (!user) {
    return null;
  }

  const directRoles = user.roleAssignments.map((assignment) => assignment.role);
  const groupRoles = user.groupMemberships.flatMap((membership) => membership.group.roles.map((groupRole) => groupRole.role));
  const roles = uniqueValues([...directRoles, ...groupRoles].map((role) => role.slug));
  const groups = uniqueValues(user.groupMemberships.map((membership) => membership.group.slug));

  const permissions = uniqueValues(
    [...directRoles, ...groupRoles]
      .flatMap((role) => role.permissions.map((rolePermission) => permissionKey(rolePermission.permission)))
  );

  return {
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    tenantId: user.tenantId,
    tenantSlug: user.tenant.slug,
    roles,
    groups,
    permissions,
    isActive: user.isActive
  };
}

export const userProfileInclude = {
  tenant: true,
  groupMemberships: {
    include: {
      group: {
        include: {
          roles: {
            include: {
              role: {
                include: {
                  permissions: {
                    include: {
                      permission: true
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  roleAssignments: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  }
};
