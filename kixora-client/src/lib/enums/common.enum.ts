export enum ProductCollection {
  SNEAKERS = "SNEAKERS",
  RUNNING = "RUNNING",
  BOOTS = "BOOTS",
  CASUAL = "CASUAL",
  LIMITED_DROP = "LIMITED_DROP",
  DISH = "DISH",
  SALAD = "SALAD",
  DESSERT = "DESSERT",
  DRINK = "DRINK",
  OTHER = "OTHER",
}

export enum ProductSize {
  SIZE_38 = "38",
  SIZE_39 = "39",
  SIZE_40 = "40",
  SIZE_41 = "41",
  SIZE_42 = "42",
  SIZE_43 = "43",
  SIZE_44 = "44",
  SIZE_45 = "45",
  SMALL = "SMALL",
  NORMAL = "NORMAL",
  LARGE = "LARGE",
  SET = "SET",
}

export enum ProductStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  DELETE = "DELETE",
}

export enum MemberType {
  USER = "USER",
  RESTAURANT = "RESTAURANT",
}

export enum MemberStatus {
  ACTIVE = "ACTIVE",
  BLOCK = "BLOCK",
  DELETE = "DELETE",
}

/** Order lifecycle: PENDING_PAYMENT -> PAID -> PROCESSING -> SHIPPED -> DELIVERED (+ CANCELLED, RETURNED) */
export enum OrderStatus {
  PENDING_PAYMENT = "PENDING_PAYMENT",
  PAID = "PAID",
  PROCESSING = "PROCESSING",
  SHIPPED = "SHIPPED",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
  RETURNED = "RETURNED",
}
