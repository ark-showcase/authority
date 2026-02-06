import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export const tenantRoutes = Router();

tenantRoutes.get(
  "/:tenantId/resources",
  authenticate,
  authorize({ requiredPermissions: ["tenant:read"], requireTenantMatch: true }),
  (req, res) => {
    res.json({
      tenantId: req.params.tenantId,
      data: "Protected tenant data"
    });
  }
);
