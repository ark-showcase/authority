import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { rateLimit } from "./services/rateLimitService.js";
import { authRoutes } from "./routes/authRoutes.js";
import { authzRoutes } from "./routes/authzRoutes.js";
import { tenantRoutes } from "./routes/tenantRoutes.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("combined"));
app.use(rateLimit({ prefix: "ratelimit:global" }));

app.get("/health/live", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/health/ready", async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    return res.json({ status: "ready" });
  } catch (error) {
    return next(error);
  }
});

app.use("/auth", authRoutes);
app.use("/authz", authzRoutes);
app.use("/tenants", tenantRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Not Found" });
});

app.use(errorHandler);
