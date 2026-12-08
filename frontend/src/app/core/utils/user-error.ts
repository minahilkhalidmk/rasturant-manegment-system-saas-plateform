export function userFacingError(err: unknown, fallback: string): string {
  const anyErr = err as { error?: { message?: string; errors?: { message?: string }[] }; message?: string };
  const raw = String(anyErr?.error?.errors?.[0]?.message || anyErr?.error?.message || anyErr?.message || '').trim();
  if (!raw) return fallback;
  if (/prisma|invocation|ECONN|sql|Http failure|:\\|:\/|\.ts:|\.js:|too large for the column/i.test(raw)) {
    return fallback;
  }
  if (raw.length > 180) return fallback;
  return raw;
}
