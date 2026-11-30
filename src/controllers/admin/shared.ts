import Errors, { Message } from "../../libs/Errors";
import { logger } from "../../libs/logger";
import { buildPaginationMeta } from "../../libs/mongo";

export const ADMIN_PAGE_SIZE = 25;

export function adminErrorMessage(err: unknown): string {
  if (err instanceof Errors) return err.message;
  logger.error("Admin request failed", { err });
  return Message.SOMETHING_WENT_WRONG;
}

export const adminPagination = (page: number, total: number, basePath: string) =>
  buildPaginationMeta(page, total, ADMIN_PAGE_SIZE, basePath);
