export function authorize({ requiredRoles = [], requiredPermissions = [], requiredGroups = [], requireTenantMatch = false } = {}) {
  return (req, res, next) => {
    const user = req.user;

    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (requireTenantMatch) {
      const requestedTenantId = req.params.tenantId || req.body?.tenantId;
      const requestedTenantSlug = req.params.tenantSlug || req.body?.tenantSlug;

      if ((requestedTenantId && requestedTenantId !== user.tenantId) || (requestedTenantSlug && requestedTenantSlug !== user.tenantSlug)) {
        return res.status(403).json({ error: "Tenant mismatch" });
      }
    }

    if (requiredRoles.length && !requiredRoles.some((role) => user.roles.includes(role))) {
      return res.status(403).json({ error: "Missing required role" });
    }

    if (requiredGroups.length && !requiredGroups.some((group) => user.groups.includes(group))) {
      return res.status(403).json({ error: "Missing required group" });
    }

    if (requiredPermissions.length && !requiredPermissions.every((permission) => user.permissions.includes(permission))) {
      return res.status(403).json({ error: "Missing required permission" });
    }

    return next();
  };
}
