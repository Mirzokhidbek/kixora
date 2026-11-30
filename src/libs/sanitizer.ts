import { Request, Response, NextFunction } from "express";

/**
 * In-place recursive sanitizer to prevent NoSQL Injection attacks.
 * Removes keys starting with '$' or containing '.' without reassigning getter properties.
 * 100% compatible with Express 5.
 */
export function sanitizeInPlace(target: unknown): void {
  if (!target || typeof target !== "object") return;

  if (Array.isArray(target)) {
    target.forEach((item) => sanitizeInPlace(item));
    return;
  }

  const record = target as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete record[key];
    } else if (typeof record[key] === "object" && record[key] !== null) {
      sanitizeInPlace(record[key]);
    }
  }
}

export const noSqlSanitizer = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  if (req.body) sanitizeInPlace(req.body);
  if (req.params) sanitizeInPlace(req.params);
  if (req.query) sanitizeInPlace(req.query);
  next();
};
