import { NextResponse } from "next/server";
import { z } from "zod";
import { setAdminSession, verifyAdminPassword } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const limitedResponse = await enforceRateLimit(request, "admin-login", 10);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = loginSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const isPasswordValid = verifyAdminPassword(parsedBody.data.password);

  if (!isPasswordValid) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  await setAdminSession();

  return NextResponse.json({ ok: true });
}
