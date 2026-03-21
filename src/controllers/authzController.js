import { z } from "zod";

const checkSchema = z.object({
  tenantId: z.string().min(1).optional(),
  roles: z.array(z.string()).optional(),
  permissions: z.array(z.string()).optional()
});

export function checkAccess(req, res) {
  const result = checkSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: "Invalid payload", details: result.error.flatten() });
  }

  const { tenantId, roles = [], permissions = [] } = result.data;
  const user = req.user;

  if (tenantId && tenantId !== user.tenantId) {
    return res.status(403).json({ allowed: false, reason: "Tenant mismatch" });
  }

  if (roles.length && !roles.some((role) => user.roles?.includes(role))) {
    return res.status(403).json({ allowed: false, reason: "Missing role" });
  }

  if (permissions.length && !permissions.every((permission) => user.permissions?.includes(permission))) {
    return res.status(403).json({ allowed: false, reason: "Missing permission" });
  }

  return res.json({ allowed: true });
}
