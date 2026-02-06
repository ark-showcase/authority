export function authorize({ requiredRoles = [], requiredPermissions = [], requireTenantMatch = false } = {}) {
  return (req, res, next) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (requireTenantMatch) {
      const requestedTenantId = req.params.tenantId || req.body?.tenantId;
      if (requestedTenantId && requestedTenantId !== user.tenantId) {
        return res.status(403).json({ error: "Tenant mismatch" });
      }
    }

    if (requiredRoles.length) {
      const hasRole = requiredRoles.some((role) => user.roles?.includes(role));
      if (!hasRole) {
        return res.status(403).json({ error: "Missing required role" });
      }
    }

    if (requiredPermissions.length) {
      const hasPermission = requiredPermissions.every((permission) => user.permissions?.includes(permission));
      if (!hasPermission) {
        return res.status(403).json({ error: "Missing required permission" });
      }
    }

    return next();
  };
}
