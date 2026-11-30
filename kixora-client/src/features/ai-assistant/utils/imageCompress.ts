import type { AIImageAttachment, AllowedImageMimeType } from "../types";

export const ALLOWED_IMAGE_MIME_TYPES: readonly AllowedImageMimeType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_IMAGE_BASE64_CHARS = 1_500_000;
export const MAX_IMAGE_DIMENSION = 800;
export const JPEG_QUALITY = 0.78;
export const DEFAULT_VISUAL_SEARCH_PROMPT = "Find shoes similar to this photo";

export function resolveChatSubmitPayload(
  rawText: string,
  attachment: AIImageAttachment | null
): { message: string; imageAttachment?: AIImageAttachment } | null {
  const trimmed = rawText.trim();
  if (!trimmed && !attachment) {
    return null;
  }
  return {
    message: trimmed || DEFAULT_VISUAL_SEARCH_PROMPT,
    imageAttachment: attachment || undefined,
  };
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(
  file: Pick<File, "type" | "size" | "name"> | null | undefined
): ImageValidationResult {
  if (!file) {
    return { valid: false, error: "Please select an image file." };
  }

  const normalizedType = String(file.type || "").toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedType as AllowedImageMimeType)) {
    return {
      valid: false,
      error: "Please upload a JPEG, PNG, or WebP shoe image.",
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: "Selected image file is empty." };
  }

  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image is too large (max 10MB). Please choose a smaller shoe photo.",
    };
  }

  return { valid: true };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode the selected image file."));
    img.src = src;
  });
}

/**
 * Compresses an uploaded or pasted footwear image on an offscreen canvas
 * (max 800px dimension, JPEG quality 0.78) and returns clean base64 + preview data URL.
 */
export async function compressImageFile(file: File): Promise<AIImageAttachment> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid shoe image.");
  }

  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Image compression requires a browser environment.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    if (!srcW || !srcH) {
      throw new Error("Could not read image dimensions.");
    }

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Failed to initialize canvas for image compression.");
    }

    // Fill crisp white backdrop so transparent PNG/WebP cutouts render cleanly as JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    let base64 = dataUrl.split(",")[1] || "";

    if (base64.length > MAX_IMAGE_BASE64_CHARS) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.55);
      base64 = dataUrl.split(",")[1] || "";
    }

    if (!base64 || base64.length > MAX_IMAGE_BASE64_CHARS) {
      throw new Error("Compressed image exceeds maximum upload size. Please try a smaller photo.");
    }

    return {
      imageBase64: base64,
      imageMimeType: "image/jpeg",
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
