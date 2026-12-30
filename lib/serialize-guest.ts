/** Strip credential fields before sending guest records to clients. */
export function serializeGuest<T extends object>(guest: T): Omit<T, "passwordHash" | "passwordSetAt" | "inviteCode"> {
  const record = guest as T & {
    passwordHash?: unknown;
    passwordSetAt?: unknown;
    inviteCode?: unknown;
  };
  const {
    passwordHash: _passwordHash,
    passwordSetAt: _passwordSetAt,
    inviteCode: _inviteCode,
    ...safeGuest
  } = record;
  return safeGuest;
}

export function serializeGuests<T extends object>(guests: T[]) {
  return guests.map((guest) => serializeGuest(guest));
}
