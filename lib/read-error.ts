/** Get the error message from a failed API response, or a fallback if it has none. */
export async function readError(response: Response, fallback: string) {
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  return payload?.error ?? fallback;
}
