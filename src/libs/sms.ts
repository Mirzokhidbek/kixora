import { env } from "./config";
import { logger } from "./logger";

/**
 * Outgoing SMS.
 * No provider is connected yet: messages are logged in development and skipped in production.
 * To connect one (e.g. Eskiz.uz), implement SmsProvider and pass it to setSmsProvider() at startup.
 */
export interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

let provider: SmsProvider | null = null;

export function setSmsProvider(next: SmsProvider | null) {
  provider = next;
}

/** NODE_ENV=test: messages are kept here instead of being sent */
export const testSmsOutbox: { phone: string; text: string }[] = [];

export const sms = {
  isEnabled: () => Boolean(provider),
  async send(phone: string, text: string): Promise<void> {
    if (!phone) return;
    if (process.env.NODE_ENV === "test") {
      testSmsOutbox.push({ phone, text });
      return;
    }
    if (!provider) {
      if (!env.isProduction) logger.info("📱 [dev sms] " + text, { to: phone });
      return;
    }
    await provider.send(phone, text);
  },
};
