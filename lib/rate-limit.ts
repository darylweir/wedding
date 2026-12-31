import { NextResponse } from "next/server";
import { db } from "@/lib/db";

const WINDOW_SECONDS = 15 * 60;

/**
 * Vercel sets these headers itself. On another host, make sure the proxy
 * overwrites them, otherwise clients can spoof their address.
 */
function getClientIp(request: Request) {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

/** Count an attempt from this client, returning a 429 response once it is over the limit. */
export async function enforceRateLimit(request: Request, action: string, limit: number) {
  return enforceRateLimitFor(getClientIp(request), action, limit);
}

/**
 * The same, for anything else to count by, such as a guest ID.
 * Counts live in Postgres because serverless instances do not share memory.
 */
export async function enforceRateLimitFor(subject: string, action: string, limit: number) {
  const key = `${action}:${subject}`;

  const [attempt] = await db.$queryRaw<Array<{ count: number; retryAfter: number }>>`
    INSERT INTO "RateLimit" AS r ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + ${WINDOW_SECONDS}::int * interval '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."resetAt" <= now() THEN 1 ELSE r."count" + 1 END,
      "resetAt" = CASE WHEN r."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE r."resetAt" END
    RETURNING "count", ceil(extract(epoch FROM "resetAt" - now()))::int AS "retryAfter"
  `;

  if (attempt.count === 1) {
    await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
  }

  if (attempt.count <= limit) return null;

  return NextResponse.json(
    { error: "Too many attempts. Please wait 15 minutes and try again." },
    { status: 429, headers: { "Retry-After": String(attempt.retryAfter) } },
  );
}
