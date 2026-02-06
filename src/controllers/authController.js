import { z } from "zod";
import { createUser, verifyUser } from "../services/userStore.js";
import { signAccessToken } from "../services/tokenService.js";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(12),
  tenantId: z.string().min(1),
  roles: z.array(z.string()).optional(),
  permissions: z.array(z.string()).optional(),
  groups: z.array(z.string()).optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(12)
});

export async function register(req, res) {
  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: "Invalid payload", details: result.error.flatten() });
  }

  try {
    const user = await createUser(result.data);
    const token = signAccessToken({
      userId: user.id,
      email: user.email,
      tenantId: user.tenantId,
      roles: user.roles,
      permissions: user.permissions,
      groups: user.groups
    });

    return res.status(201).json({ user, token });
  } catch (error) {
    if (error.code === "USER_EXISTS") {
      return res.status(409).json({ error: "User already exists" });
    }
    return res.status(500).json({ error: "Registration failed" });
  }
}

export async function login(req, res) {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: "Invalid payload", details: result.error.flatten() });
  }

  const user = await verifyUser(result.data);
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = signAccessToken({
    userId: user.id,
    email: user.email,
    tenantId: user.tenantId,
    roles: user.roles,
    permissions: user.permissions,
    groups: user.groups
  });

  return res.json({ user, token });
}
