/**
 * Logs an error without leaking data. Database errors from Drizzle carry the whole query and its
 * parameters (password hashes, emails, prices) in their message, so only the error name, the
 * database error code and the first line of the underlying message are written.
 */
export function logError(context: string, error: unknown): void {
  const e = error as { name?: string; code?: string; cause?: { code?: string; message?: string }; message?: string } | null;
  const code = e?.cause?.code ?? e?.code;
  const message = String(e?.cause?.message ?? e?.message ?? "unknown error").split("\n")[0].slice(0, 300);
  console.error(`[${context}] ${e?.name ?? "Error"}${code ? ` (${code})` : ""}: ${message}`);
}
