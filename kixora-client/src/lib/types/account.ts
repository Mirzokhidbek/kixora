/** Saved delivery address (address book) */
export interface SavedAddress {
  _id: string;
  label?: string;
  recipient: string;
  phone: string;
  city: string;
  address: string;
  postalCode?: string;
  isDefault: boolean;
}

export type SavedAddressInput = Omit<SavedAddress, "_id" | "isDefault"> & { isDefault?: boolean };

export type ReturnReason = "WRONG_SIZE" | "DEFECTIVE" | "NOT_AS_DESCRIBED" | "CHANGED_MIND" | "OTHER";
export type ReturnStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED";

export const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
  { value: "WRONG_SIZE", label: "Wrong size / fit" },
  { value: "DEFECTIVE", label: "Damaged or defective" },
  { value: "NOT_AS_DESCRIBED", label: "Not as described" },
  { value: "CHANGED_MIND", label: "Changed my mind" },
  { value: "OTHER", label: "Other" },
];

export const RETURN_STATUS_META: Record<ReturnStatus, { label: string; bg: string; color: string }> = {
  REQUESTED: { label: "Return requested", bg: "#FEF3C7", color: "#92400E" },
  APPROVED: { label: "Return approved — send the pair back", bg: "#E0E7FF", color: "#3730A3" },
  REJECTED: { label: "Return declined", bg: "#FEE2E2", color: "#991B1B" },
  COMPLETED: { label: "Returned & refunded", bg: "#DCFCE7", color: "#166534" },
};

export interface OrderReturnInfo {
  _id: string;
  status: ReturnStatus;
  reason: ReturnReason;
  note?: string;
  adminNote?: string;
  createdAt?: string;
}

export interface StockAlert {
  _id: string;
  productId: string;
  size: number | null;
  color: string | null;
}
