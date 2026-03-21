import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://authority:authority@postgres:5432/authority?schema=public"
});

const prisma = new PrismaClient({ adapter });

const PERMISSIONS = [
  ["tenant", "read", "Read tenant-scoped resources"],
  ["tenant", "write", "Write tenant-scoped resources"],
  ["user", "read", "Read user profiles"],
  ["user", "write", "Manage user profiles"],
  ["group", "read", "Read groups"],
  ["group", "write", "Manage groups"],
  ["role", "read", "Read roles"],
  ["role", "write", "Manage roles"],
  ["permission", "read", "Read permissions"],
  ["permission", "write", "Manage permissions"],
  ["token", "revoke", "Revoke refresh tokens"]
];

const ROLE_MATRIX = {
  platform_admin: [
    "tenant:read",
    "tenant:write",
    "user:read",
    "user:write",
    "group:read",
    "group:write",
    "role:read",
    "role:write",
    "permission:read",
    "permission:write",
    "token:revoke"
  ],
  tenant_reader: ["tenant:read", "user:read", "group:read", "role:read", "permission:read"],
  security_analyst: ["tenant:read", "user:read", "role:read", "permission:read", "token:revoke"]
};

async function main() {
  const slug = process.env.BOOTSTRAP_TENANT_SLUG ?? "platform";
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL ?? "admin@authority.local";
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "ChangeMeNow123!";

  const tenant = await prisma.tenant.upsert({
    where: { slug },
    update: { name: "Authority Platform", isActive: true },
    create: {
      slug,
      name: "Authority Platform",
      description: "Bootstrap tenant for the Authority auth service"
    }
  });

  const permissionIds = {};
  for (const [resource, action, description] of PERMISSIONS) {
    const permission = await prisma.permission.upsert({
      where: {
        tenantId_resource_action: {
          tenantId: tenant.id,
          resource,
          action
        }
      },
      update: { description },
      create: {
        tenantId: tenant.id,
        resource,
        action,
        description
      }
    });

    permissionIds[`${resource}:${action}`] = permission.id;
  }

  const roleIds = {};
  for (const [slugKey, permissionKeys] of Object.entries(ROLE_MATRIX)) {
    const role = await prisma.role.upsert({
      where: {
        tenantId_slug: {
          tenantId: tenant.id,
          slug: slugKey
        }
      },
      update: {
        name: slugKey.replace(/_/g, " "),
        isSystem: true
      },
      create: {
        tenantId: tenant.id,
        slug: slugKey,
        name: slugKey.replace(/_/g, " "),
        description: `Bootstrap role ${slugKey}`,
        isSystem: true
      }
    });

    roleIds[slugKey] = role.id;

    for (const permissionKey of permissionKeys) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permissionIds[permissionKey]
          }
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permissionIds[permissionKey]
        }
      });
    }
  }

  const group = await prisma.group.upsert({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug: "core-platform"
      }
    },
    update: { name: "Core Platform" },
    create: {
      tenantId: tenant.id,
      slug: "core-platform",
      name: "Core Platform",
      description: "Bootstrap operator group"
    }
  });

  await prisma.groupRole.upsert({
    where: {
      groupId_roleId: {
        groupId: group.id,
        roleId: roleIds.platform_admin
      }
    },
    update: {},
    create: {
      groupId: group.id,
      roleId: roleIds.platform_admin
    }
  });

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: {
      tenantId_email: {
        tenantId: tenant.id,
        email: adminEmail.toLowerCase()
      }
    },
    update: {
      passwordHash,
      isActive: true
    },
    create: {
      tenantId: tenant.id,
      email: adminEmail.toLowerCase(),
      passwordHash,
      displayName: "Platform Admin"
    }
  });

  await prisma.userGroup.upsert({
    where: {
      userId_groupId: {
        userId: adminUser.id,
        groupId: group.id
      }
    },
    update: {},
    create: {
      userId: adminUser.id,
      groupId: group.id
    }
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId_source: {
        userId: adminUser.id,
        roleId: roleIds.platform_admin,
        source: "DIRECT"
      }
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: roleIds.platform_admin,
      source: "DIRECT"
    }
  });

  await prisma.auditLog.create({
    data: {
      tenantId: tenant.id,
      actorUserId: adminUser.id,
      actorType: "SYSTEM",
      action: "seed.bootstrap.completed",
      entityType: "tenant",
      entityId: tenant.id,
      metadata: {
        adminEmail: adminUser.email,
        group: group.slug
      }
    }
  });

  console.log(`Seeded tenant ${tenant.slug} with admin ${adminUser.email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
