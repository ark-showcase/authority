import bcrypt from "bcryptjs";

const users = new Map();

export async function createUser({ email, password, tenantId, roles, permissions, groups }) {
  if (users.has(email)) {
    const error = new Error("User already exists");
    error.code = "USER_EXISTS";
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = {
    id: crypto.randomUUID(),
    email,
    passwordHash,
    tenantId,
    roles: roles ?? [],
    permissions: permissions ?? [],
    groups: groups ?? []
  };

  users.set(email, user);
  return { ...user, passwordHash: undefined };
}

export async function verifyUser({ email, password }) {
  const user = users.get(email);
  if (!user) {
    return null;
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    return null;
  }

  return { ...user, passwordHash: undefined };
}

export function getUserByEmail(email) {
  const user = users.get(email);
  if (!user) {
    return null;
  }
  return { ...user, passwordHash: undefined };
}
