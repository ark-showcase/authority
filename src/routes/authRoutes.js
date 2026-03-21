import { Router } from "express";
import { login, logout, me, refresh, register } from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const authRoutes = Router();

authRoutes.post("/register", register);
authRoutes.post("/login", login);
authRoutes.post("/refresh", refresh);
authRoutes.post("/logout", asyncHandler(authenticate), logout);
authRoutes.get("/me", asyncHandler(authenticate), me);
