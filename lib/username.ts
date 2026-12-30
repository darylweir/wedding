import { z } from "zod";

/** Usernames are stored and looked up in lowercase, so guests can type them in any case. */
export const newUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(64)
  .regex(/^[a-z0-9_-]+$/, "Username can contain letters, numbers, _ and -");

export const usernameLookupSchema = z.string().trim().toLowerCase().min(1).max(64);
