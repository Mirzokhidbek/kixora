import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { parse } from "../validators/common.validator";

/**
 * Express middleware generator to validate request body with a Zod schema.
 * Replaces req.body with the sanitized/whitelisted parsed data, or passes 400 error to next().
 */
export function validateBody<S extends z.ZodTypeAny>(schema: S) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = parse(schema, req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Express middleware generator to validate request query with a Zod schema.
 * Overrides the Express 5 read-only query getter safely on the current request.
 */
export function validateQuery<S extends z.ZodTypeAny>(schema: S) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = parse(schema, req.query);
      Object.defineProperty(req, "query", {
        value: parsed,
        configurable: true,
        writable: true,
        enumerable: true,
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Express middleware generator to validate request params with a Zod schema.
 */
export function validateParams<S extends z.ZodTypeAny>(schema: S) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.params = parse(schema, req.params);
      next();
    } catch (err) {
      next(err);
    }
  };
}
