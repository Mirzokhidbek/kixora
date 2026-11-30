import { Request, Response } from "express";
import { HTTPCode } from "../../libs/Errors";
import {
  adminInboxSchema,
  adminMessageStatusSchema,
  adminReviewListSchema,
  adminReviewReplySchema,
  adminReviewStatusSchema,
  parse,
} from "../../libs/validation";
import aiService from "../../services/AI.service";
import ReviewService from "../../services/Review.service";
import SupportService from "../../services/Support.service";
import { ADMIN_PAGE_SIZE, adminPagination } from "./shared";

const reviewService = new ReviewService();
const supportService = new SupportService();

export const adminInsightsController = {
  getInbox: async (req: Request, res: Response) => {
    const { page, status } = parse(adminInboxSchema, req.query);
    const { messages, total, newCount, subscriberCount } = await supportService.getMessages(
      page,
      ADMIN_PAGE_SIZE,
      status
    );
    const basePath = status ? `/admin/inbox?status=${status}&` : "/admin/inbox?";
    res.render("inbox", {
      messages,
      newCount,
      subscriberCount,
      activeStatus: status || "ALL",
      pagination: { ...adminPagination(page, total, basePath), queryJoined: true },
    });
  },

  updateMessageStatus: async (req: Request, res: Response) => {
    const { status } = parse(adminMessageStatusSchema, req.body);
    res.status(HTTPCode.OK).json({ data: await supportService.setMessageStatus(String(req.params.id), status) });
  },

  exportSubscribers: async (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="kixora-subscribers.csv"');
    res.send(await supportService.subscribersCsv());
  },

  getReviews: async (req: Request, res: Response) => {
    const { page, status } = parse(adminReviewListSchema, req.query);
    const { reviews, total, statusCounts } = await reviewService.getReviewsByAdmin(
      page,
      ADMIN_PAGE_SIZE,
      status
    );
    const basePath = status ? `/admin/review/all?status=${status}&` : "/admin/review/all?";
    res.render("reviews", {
      reviews,
      statusCounts,
      activeStatus: status || "ALL",
      pagination: { ...adminPagination(page, total, basePath), queryJoined: true },
    });
  },

  updateReviewStatus: async (req: Request, res: Response) => {
    const { reviewStatus } = parse(adminReviewStatusSchema, req.body);
    const data = await reviewService.setReviewStatus(String(req.params.id), reviewStatus);
    res.status(HTTPCode.OK).json({ data });
  },

  replyToReview: async (req: Request, res: Response) => {
    const { adminReply } = parse(adminReviewReplySchema, req.body);
    const data = await reviewService.replyToReview(String(req.params.id), adminReply);
    res.status(HTTPCode.OK).json({ data });
  },

  deleteReview: async (req: Request, res: Response) => {
    res.status(HTTPCode.OK).json(await reviewService.deleteReviewByAdmin(String(req.params.id)));
  },

  getAiAnalytics: async (req: Request, res: Response) => {
    const rawDays = Number(req.query.days);
    const days = [7, 30, 90].includes(rawDays) ? rawDays : 30;

    const [analyticsRes, healthRes] = await Promise.all([
      aiService.getAnalyticsSummary(days),
      aiService.health(),
    ]);

    const unreachable = analyticsRes.status >= 500 || healthRes.status >= 500;
    const rawSummary = analyticsRes.status === 200 ? analyticsRes.data : {};
    const zeroCount = Number(rawSummary.zero_results_count || 0);
    const totalQueries = Number(rawSummary.total_queries || 0);
    const zeroRate =
      rawSummary.zero_results_rate !== undefined
        ? Number(rawSummary.zero_results_rate)
        : totalQueries > 0
        ? Number(((zeroCount / totalQueries) * 100).toFixed(1))
        : 0;

    const summary = {
      period_days: Number(rawSummary.period_days || days),
      total_queries: totalQueries,
      avg_latency_ms: Number(rawSummary.avg_latency_ms || 0),
      zero_results_count: zeroCount,
      zero_results_rate: zeroRate,
      budget_exceeded_count: Number(rawSummary.budget_exceeded_count || 0),
      avg_max_budget: Number(rawSummary.avg_max_budget || 0),
      authenticated_ratio: Number(rawSummary.authenticated_ratio || 0),
      intents_breakdown: rawSummary.intents_breakdown || {},
      top_demanded_collections: Array.isArray(rawSummary.top_demanded_collections)
        ? rawSummary.top_demanded_collections
        : [],
      top_demanded_sizes: Array.isArray(rawSummary.top_demanded_sizes) ? rawSummary.top_demanded_sizes : [],
      top_demanded_colors: Array.isArray(rawSummary.top_demanded_colors) ? rawSummary.top_demanded_colors : [],
      unmet_demand: Array.isArray(rawSummary.unmet_demand) ? rawSummary.unmet_demand : [],
    };

    const rawHealth = healthRes.status === 200 ? healthRes.data : {};
    const aiHealth = {
      status: rawHealth.status || "unreachable",
      graph_ready: Boolean(rawHealth.graph_ready),
      catalog_count: Number(rawHealth.catalog_count || 0),
      policies_count: Number(rawHealth.policies_count || 0),
      mcp_mode: rawHealth.mcp_mode || "unknown",
    };

    res.render("ai-analytics", {
      summary,
      aiHealth,
      days,
      unreachable,
      csrfToken: res.locals.csrfToken || req.session?.csrfToken || "",
      reindexStatus: typeof req.query.reindex === "string" ? req.query.reindex : null,
      indexedCount: req.query.indexed ? Number(req.query.indexed) : null,
      reindexError: typeof req.query.error === "string" ? req.query.error : null,
    });
  },

  reindexAiCatalog: async (req: Request, res: Response) => {
    const result = await aiService.reindexCatalog();
    if (req.xhr || req.headers.accept?.includes("application/json")) {
      return res.status(result.status).json(result.data);
    }
    if (result.status >= 200 && result.status < 300) {
      const count = Number(result.data?.indexed_count ?? result.data?.total_count ?? 0);
      return res.redirect(`/admin/ai-analytics?reindex=ok&indexed=${count}`);
    }
    const errMsg = encodeURIComponent(
      String(result.data?.detail || result.data?.message || "Failed to reindex catalog")
    );
    return res.redirect(`/admin/ai-analytics?reindex=error&error=${errMsg}`);
  },
};
