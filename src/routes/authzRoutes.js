import { Router } from "express";
import { checkAccess } from "../controllers/authzController.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const authzRoutes = Router();

authzRoutes.post("/check", asyncHandler(authenticate), checkAccess);
