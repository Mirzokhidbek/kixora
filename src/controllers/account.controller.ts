import { Request, Response } from "express";
import { HTTPCode } from "../libs/Errors";
import {
  objectId,
  parse,
  returnRequestSchema,
  savedAddressSchema,
  stockAlertListSchema,
  stockAlertSchema,
} from "../libs/validation";
import { addressBookService } from "../services/AddressBook.service";
import { returnsService } from "../services/Returns.service";
import { stockAlertService } from "../services/StockAlert.service";

const idParam = (req: Request, name = "id") => parse(objectId, String(req.params[name]));

/** Signed-in customer: address book, return requests, back-in-stock alerts */
const accountController = {
  // ---------- Address book ----------
  getAddresses: async (req: Request, res: Response) => {
    res.status(HTTPCode.OK).json(await addressBookService.list(req.member!._id));
  },
  addAddress: async (req: Request, res: Response) => {
    res.status(HTTPCode.CREATED).json(await addressBookService.add(req.member!._id, parse(savedAddressSchema, req.body)));
  },
  updateAddress: async (req: Request, res: Response) => {
    const input = parse(savedAddressSchema, req.body);
    res.status(HTTPCode.OK).json(await addressBookService.update(req.member!._id, idParam(req), input));
  },
  deleteAddress: async (req: Request, res: Response) => {
    res.status(HTTPCode.OK).json(await addressBookService.remove(req.member!._id, idParam(req)));
  },
  setDefaultAddress: async (req: Request, res: Response) => {
    res.status(HTTPCode.OK).json(await addressBookService.setDefault(req.member!._id, idParam(req)));
  },

  // ---------- Returns ----------
  requestReturn: async (req: Request, res: Response) => {
    res.status(HTTPCode.CREATED).json(await returnsService.request(req.member!._id, parse(returnRequestSchema, req.body)));
  },

  // ---------- Back-in-stock alerts ----------
  getStockAlerts: async (req: Request, res: Response) => {
    const { productId } = parse(stockAlertListSchema, req.query);
    res.status(HTTPCode.OK).json(await stockAlertService.listMine(req.member!._id, productId));
  },
  subscribeStockAlert: async (req: Request, res: Response) => {
    const selection = parse(stockAlertSchema, req.body);
    res.status(HTTPCode.CREATED).json(await stockAlertService.subscribe(req.member!._id, idParam(req), selection));
  },
  unsubscribeStockAlert: async (req: Request, res: Response) => {
    const selection = parse(stockAlertSchema, req.query);
    await stockAlertService.unsubscribe(req.member!._id, idParam(req), selection);
    res.status(HTTPCode.OK).json({ ok: true });
  },
};

export default accountController;
