export enum ReturnStatus {
  /** customer asked; waiting for the store */
  REQUESTED = "REQUESTED",
  /** store agreed; customer sends the pair back */
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  /** pair received back: the order is RETURNED (stock, refund, points handled there) */
  COMPLETED = "COMPLETED",
}

export enum ReturnReason {
  WRONG_SIZE = "WRONG_SIZE",
  DEFECTIVE = "DEFECTIVE",
  NOT_AS_DESCRIBED = "NOT_AS_DESCRIBED",
  CHANGED_MIND = "CHANGED_MIND",
  OTHER = "OTHER",
}

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  [ReturnReason.WRONG_SIZE]: "Wrong size / fit",
  [ReturnReason.DEFECTIVE]: "Damaged or defective",
  [ReturnReason.NOT_AS_DESCRIBED]: "Not as described",
  [ReturnReason.CHANGED_MIND]: "Changed my mind",
  [ReturnReason.OTHER]: "Other",
};

export enum StockAlertStatus {
  PENDING = "PENDING",
  SENT = "SENT",
}
