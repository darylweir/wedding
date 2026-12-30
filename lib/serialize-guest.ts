/** Strip credential fields before sending guest records to clients. */
export function serializeGuest<T extends object>(guest: T): Omit<T, "passwordHash" | "passwordSetAt"> {
  const record = guest as T & {
    passwordHash?: unknown;
    passwordSetAt?: unknown;
  };
  const { passwordHash: _passwordHash, passwordSetAt: _passwordSetAt, ...safeGuest } = record;
  return safeGuest;
}
