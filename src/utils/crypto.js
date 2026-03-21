import crypto from "node:crypto";

export function hashToken(token, secret) {
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export function randomToken(size = 48) {
  return crypto.randomBytes(size).toString("base64url");
}
