import { Router } from "express";
import { checkAccess } from "../controllers/authzController.js";
import { authenticate } from "../middleware/authenticate.js";

export const authzRoutes = Router();

authzRoutes.post("/check", authenticate, checkAccess);
