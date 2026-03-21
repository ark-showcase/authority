import { env } from "../config/env.js";
import { redis } from "../lib/redis.js";

export function rateLimit({ prefix }) {
  return (req, res, next) => {
    const key = `${prefix}:${req.ip}`;
    const windowSeconds = env.RATE_LIMIT_WINDOW_SECONDS;
    const max = env.RATE_LIMIT_MAX;

    redis
      .multi()
      .incr(key)
      .expire(key, windowSeconds, "NX")
      .ttl(key)
      .exec()
      .then((results) => {
        const hits = Number(results?.[0]?.[1] ?? 0);
        const ttl = Number(results?.[2]?.[1] ?? windowSeconds);

        res.setHeader("RateLimit-Limit", max);
        res.setHeader("RateLimit-Remaining", Math.max(max - hits, 0));
        res.setHeader("RateLimit-Reset", Math.max(ttl, 0));

        if (hits > max) {
          return res.status(429).json({ error: "Too many requests" });
        }

        return next();
      })
      .catch(next);
  };
}
