import { httpClient } from "../../../lib/api/httpClient";
import { serverApi } from "../../../lib/config";
import type { CartItem } from "../../../lib/types/cart";
import {
  AIChatResponse,
  AIConfirmRequest,
  AIImageAttachment,
  AIProductDTO,
  AIStreamHandlers,
  AIStreamStatus,
  CartSnapshotItem,
  getOrCreateSessionId,
  mapAIProductToProduct,
} from "../types";

export class AIAgentService {
  private readonly path: string;

  constructor() {
    this.path = serverApi;
  }

  public buildChatRequestBody(
    message: string,
    cartItems: CartItem[] = [],
    currentRoute: string = "/",
    imageAttachment?: Pick<AIImageAttachment, "imageBase64" | "imageMimeType"> | null
  ): Record<string, unknown> {
    const sessionId = getOrCreateSessionId();
    const cartSnapshot: CartSnapshotItem[] = cartItems.map((item) => ({
      productId: item._id,
      quantity: item.quantity,
      size: item.size,
      color: item.color && item.color !== "Standard" ? item.color : undefined,
      name: item.name,
      price: item.price,
    }));

    const body: Record<string, unknown> = {
      message,
      sessionId,
      cartSnapshot,
      currentRoute,
    };
    if (imageAttachment?.imageBase64 && imageAttachment?.imageMimeType) {
      body.image_base64 = imageAttachment.imageBase64;
      body.image_mime_type = imageAttachment.imageMimeType;
    }
    return body;
  }

  public async sendMessage(
    message: string,
    cartItems: CartItem[] = [],
    currentRoute: string = "/",
    imageAttachment?: Pick<AIImageAttachment, "imageBase64" | "imageMimeType"> | null
  ): Promise<AIChatResponse> {
    const body = this.buildChatRequestBody(message, cartItems, currentRoute, imageAttachment);

    const response = await httpClient.post<AIChatResponse>("/ai/chat", body, {
      timeout: 30000,
    });

    return response.data;
  }

  public async streamMessage(
    message: string,
    cartItems: CartItem[] = [],
    currentRoute: string = "/",
    handlers: AIStreamHandlers,
    signal?: AbortSignal,
    imageAttachment?: Pick<AIImageAttachment, "imageBase64" | "imageMimeType"> | null
  ): Promise<void> {
    const body = this.buildChatRequestBody(message, cartItems, currentRoute, imageAttachment);

    const url = `${this.path}/ai/chat/stream`;
    let response: Response;

    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        credentials: "include",
        body: JSON.stringify(body),
        signal,
      });
    } catch (err: any) {
      if (err.name === "AbortError" || signal?.aborted) {
        return;
      }
      try {
        const fallbackRes = await this.sendMessage(
          message,
          cartItems,
          currentRoute,
          imageAttachment
        );
        handlers.onDone?.(fallbackRes);
        return;
      } catch (fallbackErr: any) {
        handlers.onError?.(fallbackErr?.message || "Failed to connect to the AI assistant.");
        return;
      }
    }

    const contentType = response.headers.get("Content-Type") || "";
    if (!response.ok) {
      let errMsg = `Assistant request failed (${response.status}).`;
      if (contentType.includes("application/json")) {
        try {
          const errData = await response.json();
          errMsg = errData?.chat_message || errData?.message || errData?.detail || errMsg;
        } catch {
          // Ignore malformed error JSON and keep status-based message
        }
      }
      handlers.onError?.(errMsg);
      return;
    }

    if (!contentType.includes("text/event-stream")) {
      if (contentType.includes("application/json")) {
        try {
          const data = (await response.json()) as AIChatResponse;
          handlers.onDone?.(data);
          return;
        } catch {
          // Fall through to non-streaming /ai/chat endpoint
        }
      }
      try {
        const fallbackRes = await this.sendMessage(
          message,
          cartItems,
          currentRoute,
          imageAttachment
        );
        handlers.onDone?.(fallbackRes);
        return;
      } catch (fallbackErr: any) {
        handlers.onError?.(fallbackErr?.message || "Failed to connect to the AI assistant.");
        return;
      }
    }

    if (!response.body) {
      handlers.onError?.("Empty response stream received from assistant.");
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let terminalHandled = false;

    const processSseBlock = (block: string) => {
      if (!block.trim()) return;
      let eventName = "message";
      let dataStr = "";

      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          const val = line.slice(5).trim();
          dataStr = dataStr ? `${dataStr}\n${val}` : val;
        }
      }

      if (!dataStr) return;

      try {
        const parsed = JSON.parse(dataStr);
        if (eventName === "status") {
          handlers.onStatus?.(parsed as AIStreamStatus);
        } else if (eventName === "ui_action") {
          handlers.onUIAction?.(parsed);
        } else if (eventName === "token") {
          if (parsed.delta) handlers.onToken?.(parsed.delta);
        } else if (eventName === "done") {
          terminalHandled = true;
          handlers.onDone?.(parsed as AIChatResponse);
        } else if (eventName === "error") {
          terminalHandled = true;
          handlers.onError?.(parsed.message || "An unexpected error occurred.");
        }
      } catch {
        if (eventName === "token") {
          handlers.onToken?.(dataStr);
        }
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || "";
        for (const block of blocks) processSseBlock(block);
      }

      buffer += decoder.decode();
      if (buffer.trim()) processSseBlock(buffer);

      if (!terminalHandled && !signal?.aborted) {
        handlers.onError?.("Assistant stream ended unexpectedly. Please try again.");
      }
    } catch (streamErr: any) {
      if (streamErr.name === "AbortError" || signal?.aborted) {
        return;
      }
      handlers.onError?.("Error occurred while reading the real-time stream.");
    }
  }

  public async confirmAction(req: AIConfirmRequest): Promise<AIChatResponse> {
    const response = await httpClient.post<AIChatResponse>("/ai/confirm", req);
    return response.data;
  }

  public async checkHealth(): Promise<{ status: string }> {
    const response = await httpClient.get<{ status: string }>("/ai/health");
    return response.data;
  }
}

export { mapAIProductToProduct, type AIProductDTO };
export const aiAgentService = new AIAgentService();
export default AIAgentService;
