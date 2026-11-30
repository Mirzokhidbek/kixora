export const BCRYPT_ROUNDS = 10;

export function isDuplicateKeyError(
  err: unknown
): err is { code: number; keyPattern?: Record<string, unknown> } {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

export function buildPaginationMeta(
  page: number,
  total: number,
  pageSize: number,
  basePath: string
) {
  return {
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    total,
    basePath,
  };
}
