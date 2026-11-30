import { describe, expect, it } from "vitest";
import {
  DEFAULT_VISUAL_SEARCH_PROMPT,
  resolveChatSubmitPayload,
  validateImageFile,
} from "../features/ai-assistant/utils/imageCompress";
import { AIAgentService } from "../features/ai-assistant/api/aiAgentService";
import { aiAssistantReducer, addUserMessage } from "../features/ai-assistant";
import type { AIImageAttachment } from "../features/ai-assistant/types";

describe("Visual Search Frontend Helpers", () => {
  it("validates allowed image types and rejects non-images or >10MB files", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 500_000, name: "shoe.jpg" })).toEqual({
      valid: true,
    });
    expect(validateImageFile({ type: "image/png", size: 120_000, name: "shoe.png" })).toEqual({
      valid: true,
    });
    expect(validateImageFile({ type: "image/webp", size: 120_000, name: "shoe.webp" })).toEqual({
      valid: true,
    });

    const badMime = validateImageFile({ type: "image/svg+xml", size: 1024, name: "bad.svg" });
    expect(badMime.valid).toBe(false);
    expect(badMime.error).toContain("JPEG, PNG, or WebP");

    const nonImage = validateImageFile({ type: "application/pdf", size: 1024, name: "doc.pdf" });
    expect(nonImage.valid).toBe(false);

    const emptyFile = validateImageFile({ type: "image/jpeg", size: 0, name: "empty.jpg" });
    expect(emptyFile.valid).toBe(false);

    const tooLarge = validateImageFile({
      type: "image/jpeg",
      size: 10 * 1024 * 1024 + 1,
      name: "huge.jpg",
    });
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.error).toContain("10MB");
  });

  it("auto-fills prompt for image-only submit and builds image payload cleanly", () => {
    const attachment: AIImageAttachment = {
      imageBase64: "AQIDBA==",
      imageMimeType: "image/jpeg",
      previewUrl: "data:image/jpeg;base64,AQIDBA==",
    };

    expect(resolveChatSubmitPayload("   ", null)).toBeNull();
    expect(resolveChatSubmitPayload("   ", attachment)).toEqual({
      message: DEFAULT_VISUAL_SEARCH_PROMPT,
      imageAttachment: attachment,
    });
    expect(resolveChatSubmitPayload("under $150 in EU 42", attachment)).toEqual({
      message: "under $150 in EU 42",
      imageAttachment: attachment,
    });

    const svc = new AIAgentService();
    const withImage = svc.buildChatRequestBody("Find shoes", [], "/", attachment);
    expect(withImage.image_base64).toBe("AQIDBA==");
    expect(withImage.image_mime_type).toBe("image/jpeg");

    const withoutImage = svc.buildChatRequestBody("Hello", [], "/");
    expect(withoutImage.image_base64).toBeUndefined();
    expect(withoutImage.image_mime_type).toBeUndefined();
  });

  it("stores imagePreviewUrl on user chat messages in Redux slice", () => {
    const state1 = aiAssistantReducer(
      undefined,
      addUserMessage({
        content: DEFAULT_VISUAL_SEARCH_PROMPT,
        imagePreviewUrl: "data:image/jpeg;base64,AQIDBA==",
      })
    );
    expect(state1.messages).toHaveLength(1);
    expect(state1.messages[0].imagePreviewUrl).toBe("data:image/jpeg;base64,AQIDBA==");

    const state2 = aiAssistantReducer(state1, addUserMessage("Plain follow-up"));
    expect(state2.messages).toHaveLength(2);
    expect(state2.messages[1].imagePreviewUrl).toBeUndefined();
  });
});
