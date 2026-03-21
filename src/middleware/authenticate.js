import { getAuthorizationContext } from "../services/userService.js";
import { verifyAccessToken } from "../services/tokenService.js";

export async function authenticate(req, res, next) {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing bearer token" });
  }

  const token = header.slice("Bearer ".length).trim();

  try {
    const payload = verifyAccessToken(token);
    const authContext = await getAuthorizationContext(payload.sub);

    if (!authContext?.isActive) {
      return res.status(401).json({ error: "User is inactive or missing" });
    }

    req.user = authContext;
    req.accessToken = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}
