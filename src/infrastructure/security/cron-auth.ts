import { timingSafeEqual } from "node:crypto";

export function verifyCronBearerToken(
  authorizationHeader: string | null,
  expectedSecret: string
): boolean {
  const secret = expectedSecret.trim();
  if (!secret || !authorizationHeader) return false;

  const prefix = "Bearer ";
  if (!authorizationHeader.startsWith(prefix)) return false;

  const provided = authorizationHeader.slice(prefix.length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
