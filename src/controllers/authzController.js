import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler.js";

const checkSchema = z.object({
  tenantId: z.string().optional(),
  tenantSlug: z.string().optional(),
  roles: z.array(z.string()).default([]),
  groups: z.array(z.string()).default([]),
  permissions: z.array(z.string()).default([])
});

export const checkAccess = asyncHandler(async (req, res) => {
  const { tenantId, tenantSlug, roles, groups, permissions } = checkSchema.parse(req.body);
  const user = req.user;

  if ((tenantId && tenantId !== user.tenantId) || (tenantSlug && tenantSlug !== user.tenantSlug)) {
    return res.status(403).json({ allowed: false, reason: "Tenant mismatch" });
  }

  if (roles.length && !roles.some((role) => user.roles.includes(role))) {
    return res.status(403).json({ allowed: false, reason: "Missing role" });
  }

  if (groups.length && !groups.some((group) => user.groups.includes(group))) {
    return res.status(403).json({ allowed: false, reason: "Missing group" });
  }

  if (permissions.length && !permissions.every((permission) => user.permissions.includes(permission))) {
    return res.status(403).json({ allowed: false, reason: "Missing permission" });
  }

  return res.json({ allowed: true, evaluatedAgainst: user });
});
