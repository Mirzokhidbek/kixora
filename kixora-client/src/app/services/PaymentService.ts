import { httpClient } from "../../lib/api/httpClient";
import type { Order } from "../../lib/types/order";

export type PaymentMethod = "TEST" | "MANUAL";

export interface PaymentConfig {
  mode: "test" | "manual";
  methods: PaymentMethod[];
  currency: string;
}

/** Payments are confirmed by the server only; the client never marks an order as paid */
export class PaymentService {
  public async getConfig(): Promise<PaymentConfig> {
    const result = await httpClient.get<PaymentConfig>("/payment/config");
    return result.data;
  }

  /** Test mode only: simulated provider confirms the payment (no real money) */
  public async payWithTestProvider(orderId: string): Promise<Order> {
    const result = await httpClient.post<Order>("/payment/test/pay", { orderId });
    return result.data;
  }
}

export const paymentService = new PaymentService();
export default PaymentService;
