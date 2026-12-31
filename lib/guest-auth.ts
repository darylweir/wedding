import { randomBytes, scrypt as nodeScrypt, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";

const scrypt = promisify(nodeScrypt);

const GUEST_COOKIE_NAME = "guest_rsvp_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;
const RESET_TTL_SECONDS = 60 * 60;

type GuestTokenPayload = {
  /** Keeps a reset link from working as a session, and the other way round. */
  role: "guest" | "password-reset";
  guestId: string;
  /** When the password was set (ms), so a reset ends older sessions and links for good. */
  passwordSetAt: number;
  exp: number;
};

function getSessionSecret() {
  const secret = process.env.GUEST_SESSION_SECRET;

  if (!secret) {
    throw new Error("GUEST_SESSION_SECRET is not configured");
  }

  return secret;
}

function createSignature(payloadBase64: string) {
  return createHmac("sha256", getSessionSecret())
    .update(payloadBase64)
    .digest("base64url");
}

function encodeToken(payload: GuestTokenPayload) {
  const payloadBase64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = createSignature(payloadBase64);

  return `${payloadBase64}.${signature}`;
}

function decodeToken(token: string, role: GuestTokenPayload["role"]): GuestTokenPayload | null {
  const [payloadBase64, signature] = token.split(".");

  if (!payloadBase64 || !signature) {
    return null;
  }

  const expectedSignature = createSignature(payloadBase64);
  const signatureBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64url").toString("utf8"),
    ) as GuestTokenPayload;

    if (
      payload.role !== role ||
      typeof payload.guestId !== "string" ||
      typeof payload.passwordSetAt !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/** Sign a token for a password reset link. It stops working once the password changes. */
export function createPasswordResetToken(guestId: string, passwordSetAt: Date | null) {
  return encodeToken({
    role: "password-reset",
    guestId,
    passwordSetAt: passwordSetAt?.getTime() ?? 0,
    exp: Math.floor(Date.now() / 1000) + RESET_TTL_SECONDS,
  });
}

export function readPasswordResetToken(token: string) {
  return decodeToken(token, "password-reset");
}

export async function hashGuestPassword(password: string) {
  const salt = randomBytes(16);
  const keyLength = 64;
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;

  return `scrypt$${salt.toString("base64url")}$${derivedKey.toString("base64url")}`;
}

export async function verifyGuestPassword(candidatePassword: string, storedHash: string) {
  const [algorithm, saltBase64, hashBase64] = storedHash.split("$");

  if (algorithm !== "scrypt" || !saltBase64 || !hashBase64) {
    return false;
  }

  const salt = Buffer.from(saltBase64, "base64url");
  const expectedHash = Buffer.from(hashBase64, "base64url");
  const candidateHash = (await scrypt(candidatePassword, salt, expectedHash.length)) as Buffer;

  return (
    expectedHash.length === candidateHash.length &&
    timingSafeEqual(expectedHash, candidateHash)
  );
}

export async function setGuestSession(guestId: string, passwordSetAt: Date | null) {
  const cookieStore = await cookies();
  const token = encodeToken({
    role: "guest",
    guestId,
    passwordSetAt: passwordSetAt?.getTime() ?? 0,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  });

  cookieStore.set(GUEST_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearGuestSession() {
  const cookieStore = await cookies();
  cookieStore.delete(GUEST_COOKIE_NAME);
}

export async function getGuestSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(GUEST_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  return decodeToken(token, "guest");
}
