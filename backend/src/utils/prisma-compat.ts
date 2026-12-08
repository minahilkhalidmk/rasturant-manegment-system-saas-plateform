export function unknownPrismaFields(err: unknown): string[] {
  const msg = String((err as { message?: string })?.message || err || '');
  const args = [...msg.matchAll(/Unknown (?:argument|field) `([^`]+)`/g)].map((m) => m[1]);
  const cols = [...msg.matchAll(/Unknown column ['`]([^'`]+)['`]/gi)].map((m) => m[1]);
  return [...new Set([...args, ...cols])];
}

export function omitKeys<T extends Record<string, unknown>>(data: T, keys: Set<string>): T {
  if (!keys.size) return data;
  const next = { ...data };
  for (const key of keys) {
    delete next[key];
  }
  return next;
}

const RELATION_KEYS = new Set(['items', 'category', 'cuisineRef', 'include', 'omit', 'branch', 'product', 'order']);

export function prismaOmitArg(omit: Set<string>): Record<string, true> | undefined {
  if (!omit.size || omit.has('omit')) return undefined;
  const obj: Record<string, true> = {};
  for (const key of omit) {
    if (RELATION_KEYS.has(key)) continue;
    obj[key] = true;
  }
  return Object.keys(obj).length ? obj : undefined;
}

export async function withPrismaCompat<T>(run: (omit: Set<string>) => Promise<T>): Promise<T> {
  const omit = new Set<string>();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      return await run(omit);
    } catch (err) {
      lastErr = err;
      const fields = unknownPrismaFields(err).filter((field) => !omit.has(field));
      if (!fields.length) throw err;
      fields.forEach((field) => omit.add(field));
    }
  }
  throw lastErr;
}
