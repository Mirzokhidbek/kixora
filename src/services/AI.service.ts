import { Response } from "express";
import { z } from "zod";
import { env } from "../libs/config";
import { HTTPCode } from "../libs/Errors";
import { logger } from "../libs/logger";
import { aiChatSchema, aiConfirmSchema } from "../validators/ai.validator";

export type AIChatInput = z.infer<typeof aiChatSchema>;
export type AIConfirmInput = z.infer<typeof aiConfirmSchema>;

export interface AIProxyResult {
  status: number;
  data: any;
}

const TIMEOUT_MS = {
  chat: 45_000,
  stream: 90_000,
  quick: 10_000,
  reindex: 60_000,
  sync: 4_000,
} as const;

export class AIService {
  private internalHeaders(contentTypeJson = true, userId?: string, token?: string): Record<string, string> {
    const headers: Record<string, string> = {
      "X-Internal-Secret": env.internalApiSecret,
    };
    if (contentTypeJson) headers["Content-Type"] = "application/json";
    if (userId !== undefined) headers["X-Kixora-User-Id"] = userId;
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }

  private buildChatPayload(input: AIChatInput): Record<string, unknown> {
    const payload: Record<string, unknown> = {
      message: input.message,
      sessionId: input.sessionId,
      cartSnapshot: input.cartSnapshot,
      currentRoute: input.currentRoute,
    };
    if (input.image_base64 && input.image_mime_type) {
      payload.image_base64 = input.image_base64;
      payload.image_mime_type = input.image_mime_type;
    }
    return payload;
  }

  private chatFallback(chatMessage: string, threadId = "") {
    return {
      chat_message: chatMessage,
      ui_action: "NONE",
      ui_payload: null,
      sources: [],
      thread_id: threadId,
      requires_confirmation: false,
    };
  }

  private async fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<AIProxyResult> {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    const data = await response.json().catch(() => ({
      chat_message: "Error parsing response.",
      ui_action: "NONE",
    }));
    return { status: response.status, data };
  }

  /** Forwards non-streaming chat turn to Python FastAPI AI Gateway */
  public async chat(input: AIChatInput, userId: string, token?: string): Promise<AIProxyResult> {
    try {
      return await this.fetchJson(
        `${env.aiAgentUrl}/internal/ai/chat`,
        {
          method: "POST",
          headers: this.internalHeaders(true, userId, token),
          body: JSON.stringify(this.buildChatPayload(input)),
        },
        TIMEOUT_MS.chat
      );
    } catch (err) {
      logger.error("AI gateway chat proxy failed", { err });
      return {
        status: HTTPCode.SERVICE_UNAVAILABLE,
        data: this.chatFallback("Failed to connect to the AI assistant service. Please try again later."),
      };
    }
  }

  /** Forwards streaming chat turn with SSE piping to client */
  public async chatStream(
    input: AIChatInput,
    userId: string,
    token: string | undefined,
    res: Response,
    abortSignal?: AbortSignal
  ): Promise<void> {
    let headersSent = false;
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS.stream);
    const signal = abortSignal ? AbortSignal.any([abortSignal, timeoutSignal]) : timeoutSignal;

    try {
      const response = await fetch(`${env.aiAgentUrl}/internal/ai/chat/stream`, {
        method: "POST",
        headers: this.internalHeaders(true, userId, token),
        body: JSON.stringify(this.buildChatPayload(input)),
        signal,
      });

      if (!response.ok || !response.body) {
        const errorData = await response.json().catch(() => ({}));
        if (!res.writableEnded) {
          res.status(response.status || HTTPCode.SERVICE_UNAVAILABLE).json(errorData);
        }
        return;
      }

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.flushHeaders?.();
      headersSent = true;

      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done || res.writableEnded) break;
        if (value) {
          res.write(value);
          (res as { flush?: () => void }).flush?.();
        }
      }
      if (!res.writableEnded) res.end();
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name === "AbortError" || abortSignal?.aborted) {
        logger.info("Client aborted SSE chat stream");
        if (headersSent && !res.writableEnded) res.end();
        return;
      }

      logger.error("AI gateway chat stream proxy failed", { err });
      if (res.writableEnded) return;
      if (!headersSent) {
        res
          .status(HTTPCode.SERVICE_UNAVAILABLE)
          .json(this.chatFallback("Failed to connect to the AI assistant service. Please try again later."));
      } else {
        const errEvent = `event: error\ndata: ${JSON.stringify({ message: "Connection lost. Please try again." })}\n\n`;
        res.write(errEvent);
        res.end();
      }
    }
  }

  /** Forwards Human-In-The-Loop action confirmation/rejection to Python FastAPI AI Gateway */
  public async confirm(input: AIConfirmInput, userId: string, token?: string): Promise<AIProxyResult> {
    try {
      return await this.fetchJson(
        `${env.aiAgentUrl}/internal/ai/confirm`,
        {
          method: "POST",
          headers: this.internalHeaders(true, userId, token),
          body: JSON.stringify({
            threadId: input.threadId,
            idempotencyKey: input.idempotencyKey,
            approved: input.approved,
          }),
        },
        TIMEOUT_MS.chat
      );
    } catch (err) {
      logger.error("AI gateway confirm proxy failed", { err });
      return {
        status: HTTPCode.SERVICE_UNAVAILABLE,
        data: this.chatFallback("An error occurred while confirming the action. Please try again.", input.threadId),
      };
    }
  }

  /** Proxies AI agent health status */
  public async health(): Promise<AIProxyResult> {
    try {
      return await this.fetchJson(
        `${env.aiAgentUrl}/internal/ai/health`,
        { method: "GET", headers: this.internalHeaders(false) },
        TIMEOUT_MS.quick
      );
    } catch {
      return {
        status: HTTPCode.SERVICE_UNAVAILABLE,
        data: { status: "unreachable", service: "kixora-ai-gateway" },
      };
    }
  }

  /** Proxies AI Demand Analytics summary */
  public async analyticsSummary(days = "30"): Promise<AIProxyResult> {
    const safeDays = Math.min(Math.max(Number(days) || 30, 1), 365);
    try {
      return await this.fetchJson(
        `${env.aiAgentUrl}/internal/ai/analytics/summary?days=${safeDays}`,
        { method: "GET", headers: this.internalHeaders(false) },
        TIMEOUT_MS.quick
      );
    } catch (err) {
      logger.error("AI gateway analytics summary proxy failed", { err });
      return {
        status: HTTPCode.SERVICE_UNAVAILABLE,
        data: { error: "ANALYTICS_UNAVAILABLE", message: "Failed to retrieve AI demand analytics summary." },
      };
    }
  }

  public async getAnalyticsSummary(days: string | number = 30): Promise<AIProxyResult> {
    return this.analyticsSummary(String(days));
  }

  /** Triggers ChromaDB kixora_catalog reindexing via FastAPI gateway */
  public async reindexCatalog(): Promise<AIProxyResult> {
    try {
      return await this.fetchJson(
        `${env.aiAgentUrl}/internal/ai/catalog/reindex`,
        { method: "POST", headers: this.internalHeaders(true) },
        TIMEOUT_MS.reindex
      );
    } catch (err) {
      logger.error("AI gateway catalog reindex proxy failed", { err });
      return {
        status: HTTPCode.SERVICE_UNAVAILABLE,
        data: { error: "REINDEX_UNAVAILABLE", message: "Failed to trigger AI catalog reindex." },
      };
    }
  }

  /** Non-blocking single-product upsert webhook into FastAPI ChromaDB index */
  public async syncProductUpsert(product: Record<string, unknown>): Promise<boolean> {
    return this.syncWebhook(
      `${env.aiAgentUrl}/internal/ai/catalog/upsert`,
      { method: "POST", headers: this.internalHeaders(true), body: JSON.stringify(product) },
      "upsert",
      String(product._id || product.id || "")
    );
  }

  /** Non-blocking single-product deletion webhook into FastAPI ChromaDB index */
  public async syncProductDelete(productId: string): Promise<boolean> {
    const cleanedId = String(productId || "").trim();
    if (!cleanedId) return false;
    return this.syncWebhook(
      `${env.aiAgentUrl}/internal/ai/catalog/${encodeURIComponent(cleanedId)}`,
      { method: "DELETE", headers: this.internalHeaders(false) },
      "delete",
      cleanedId
    );
  }

  private async syncWebhook(url: string, init: RequestInit, action: string, productId: string): Promise<boolean> {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS.sync) });
      if (!response.ok) {
        logger.warn(`AI catalog ${action} returned non-OK status`, { status: response.status, productId });
        return false;
      }
      return true;
    } catch (err) {
      logger.warn(`AI catalog ${action} sync failed (AI agent offline or timed out)`, { err, productId });
      return false;
    }
  }
}

export default new AIService();
