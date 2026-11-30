import { Request, Response } from "express";
import aiService from "../services/AI.service";
import { aiChatSchema, aiConfirmSchema, parse } from "../validators";
import { extractToken } from "../middlewares/auth";

/**
 * AI Controller (Thin HTTP Adapter)
 * Delegates all proxying, network requests, streaming, and error mapping to AIService.
 */
const aiController = {
  chat: async (req: Request, res: Response): Promise<void> => {
    const input = parse(aiChatSchema, req.body);
    const userId = req.member?._id ? String(req.member._id) : "guest";
    const token = req.member ? extractToken(req) : undefined;

    const result = await aiService.chat(input, userId, token);
    res.status(result.status).json(result.data);
  },

  chatStream: async (req: Request, res: Response): Promise<void> => {
    const input = parse(aiChatSchema, req.body);
    const userId = req.member?._id ? String(req.member._id) : "guest";
    const token = req.member ? extractToken(req) : undefined;

    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) abortController.abort();
    });

    await aiService.chatStream(input, userId, token, res, abortController.signal);
  },

  confirm: async (req: Request, res: Response): Promise<void> => {
    const input = parse(aiConfirmSchema, req.body);
    const userId = req.member?._id ? String(req.member._id) : "guest";
    const token = req.member ? extractToken(req) : undefined;

    const result = await aiService.confirm(input, userId, token);
    res.status(result.status).json(result.data);
  },

  health: async (_req: Request, res: Response): Promise<void> => {
    const result = await aiService.health();
    res.status(result.status).json(result.data);
  },

  analyticsSummary: async (req: Request, res: Response): Promise<void> => {
    const parsedDays = Number.parseInt(String(req.query.days || "30"), 10);
    const days = String(Number.isFinite(parsedDays) ? Math.min(365, Math.max(1, parsedDays)) : 30);
    const result = await aiService.analyticsSummary(days);
    res.status(result.status).json(result.data);
  },
};

export default aiController;
