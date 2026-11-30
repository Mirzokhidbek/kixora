import { httpClient } from "../../lib/api/httpClient";

/** Help-page contact form and newsletter (stored on the server, visible in the admin inbox) */
export class SupportService {
  public async sendMessage(input: { name: string; contact: string; message: string }): Promise<void> {
    await httpClient.post("/support/message", input);
  }

  public async subscribe(email: string): Promise<void> {
    await httpClient.post("/newsletter/subscribe", { email });
  }

  public async unsubscribe(email: string, token: string): Promise<void> {
    await httpClient.post("/newsletter/unsubscribe", { email, token });
  }
}

export const supportService = new SupportService();
export default SupportService;
