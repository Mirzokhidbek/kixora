import { Request, Response } from "express";
import { RETURN_REASON_LABELS } from "../../libs/enums/account.enum";
import { HTTPCode } from "../../libs/Errors";
import {
  adminListSchema,
  adminOrderUpdateSchema,
  couponCreateSchema,
  couponStatusSchema,
  parse,
  returnDecisionSchema,
  returnListSchema,
} from "../../libs/validation";
import { couponService } from "../../services/Coupon.service";
import OrderService from "../../services/Order.service";
import { returnsService } from "../../services/Returns.service";
import { ADMIN_PAGE_SIZE, adminPagination } from "./shared";

const orderService = new OrderService();

export const adminOrdersController = {
  getAllOrders: async (req: Request, res: Response) => {
    const { page } = parse(adminListSchema, req.query);
    const { orders, total } = await orderService.getAllOrdersByAdmin(page, ADMIN_PAGE_SIZE);
    res.render("orders", { orders, pagination: adminPagination(page, total, "/admin/order/all") });
  },

  updateChosenOrder: async (req: Request, res: Response) => {
    const data = await orderService.updateOrderByAdmin(parse(adminOrderUpdateSchema, req.body));
    res.status(HTTPCode.OK).json({ data });
  },

  getReturns: async (req: Request, res: Response) => {
    const { status } = parse(returnListSchema, req.query);
    const { requests, statusCounts } = await returnsService.listForAdmin(status);
    res.render("returns", {
      requests,
      statusCounts,
      activeStatus: status || "ALL",
      reasonLabels: RETURN_REASON_LABELS,
    });
  },

  decideReturn: async (req: Request, res: Response) => {
    const { decision, adminNote } = parse(returnDecisionSchema, req.body);
    const data = await returnsService.decide(String(req.params.id), decision, adminNote || "");
    res.status(HTTPCode.OK).json({ data });
  },

  completeReturn: async (req: Request, res: Response) => {
    const data = await returnsService.complete(String(req.params.id));
    res.status(HTTPCode.OK).json({ data });
  },

  getCoupons: async (_req: Request, res: Response) => {
    res.render("coupons", { coupons: await couponService.list() });
  },

  createCoupon: async (req: Request, res: Response) => {
    const data = await couponService.create(parse(couponCreateSchema, req.body));
    res.status(HTTPCode.CREATED).json({ data });
  },

  setCouponStatus: async (req: Request, res: Response) => {
    const { isActive } = parse(couponStatusSchema, req.body);
    const data = await couponService.setActive(String(req.params.id), isActive);
    res.status(HTTPCode.OK).json({ data });
  },
};
