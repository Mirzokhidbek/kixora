/**
 * AccountService - signed-in customer features: address book, return requests,
 * back-in-stock alerts. All rules are enforced by the server.
 */
import { httpClient } from "../../lib/api/httpClient";
import type { ReturnReason, SavedAddress, SavedAddressInput, StockAlert } from "../../lib/types/account";

export class AccountService {
  // Address book (each call returns the whole updated list)
  public async getAddresses(): Promise<SavedAddress[]> {
    return (await httpClient.get<SavedAddress[]>("/member/addresses")).data;
  }
  public async addAddress(input: SavedAddressInput): Promise<SavedAddress[]> {
    return (await httpClient.post<SavedAddress[]>("/member/addresses", input)).data;
  }
  public async updateAddress(id: string, input: SavedAddressInput): Promise<SavedAddress[]> {
    return (await httpClient.put<SavedAddress[]>(`/member/addresses/${id}`, input)).data;
  }
  public async deleteAddress(id: string): Promise<SavedAddress[]> {
    return (await httpClient.delete<SavedAddress[]>(`/member/addresses/${id}`)).data;
  }
  public async setDefaultAddress(id: string): Promise<SavedAddress[]> {
    return (await httpClient.post<SavedAddress[]>(`/member/addresses/${id}/default`)).data;
  }

  // Returns
  public async requestReturn(orderId: string, reason: ReturnReason, note?: string): Promise<void> {
    await httpClient.post("/order/return", { orderId, reason, note: note || undefined });
  }

  // Back-in-stock alerts
  public async getStockAlerts(productId?: string): Promise<StockAlert[]> {
    return (await httpClient.get<StockAlert[]>("/member/stock-alerts", { params: productId ? { productId } : {} })).data;
  }
  public async subscribeStockAlert(productId: string, size?: number | null, color?: string | null): Promise<void> {
    await httpClient.post(`/product/${productId}/stock-alert`, { size: size ?? null, color: color ?? null });
  }
  public async unsubscribeStockAlert(productId: string, size?: number | null, color?: string | null): Promise<void> {
    await httpClient.delete(`/product/${productId}/stock-alert`, {
      params: { ...(size != null ? { size } : {}), ...(color ? { color } : {}) },
    });
  }
}

export const accountService = new AccountService();
export default AccountService;
