import { Router } from "express";
import { createGroup, createRole, createTenant, listTenantIam, listTenants } from "../controllers/managementController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const tenantRoutes = Router();

tenantRoutes.use(asyncHandler(authenticate));

tenantRoutes.get("/", authorize({ requiredPermissions: ["tenant:read"] }), listTenants);
tenantRoutes.post("/", authorize({ requiredPermissions: ["tenant:write"] }), createTenant);
tenantRoutes.get("/:tenantSlug", authorize({ requiredPermissions: ["tenant:read"], requireTenantMatch: true }), listTenantIam);
tenantRoutes.post("/:tenantSlug/groups", authorize({ requiredPermissions: ["group:write"], requireTenantMatch: true }), createGroup);
tenantRoutes.post("/:tenantSlug/roles", authorize({ requiredPermissions: ["role:write"], requireTenantMatch: true }), createRole);
tenantRoutes.get(
  "/:tenantSlug/resources",
  authorize({ requiredPermissions: ["tenant:read"], requireTenantMatch: true }),
  (req, res) => {
    res.json({
      tenantSlug: req.params.tenantSlug,
      data: "Protected tenant data",
      actor: req.user
    });
  }
);
