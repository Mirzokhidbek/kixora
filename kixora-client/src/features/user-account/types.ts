import { ProductCollection } from "../../lib/enums/common.enum";

export type AccountTabKey = "profile" | "addresses" | "fit" | "wishlist" | "orders" | "security";

export const ACCOUNT_TABS: ReadonlyArray<{
  key: AccountTabKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: "profile",
    label: "Profile & Delivery",
    shortLabel: "Profile",
    description: "Identity, contact details, and shipping address",
  },
  {
    key: "addresses",
    label: "Saved Addresses",
    shortLabel: "Addresses",
    description: "Delivery addresses for one-tap checkout",
  },
  {
    key: "fit",
    label: "Fit Preferences",
    shortLabel: "Fit & Size",
    description: "Preferred EU sizing, silhouettes, and AI styling profile",
  },
  {
    key: "wishlist",
    label: "Saved Wishlist",
    shortLabel: "Wishlist",
    description: "Curated footwear saved for upcoming drops",
  },
  {
    key: "orders",
    label: "Recent Orders",
    shortLabel: "Orders",
    description: "Live order history and shipment statuses",
  },
  {
    key: "security",
    label: "Security & Sign-In",
    shortLabel: "Security",
    description: "Password controls, OAuth links, and session hygiene",
  },
];

export const FOOTWEAR_COLLECTION_OPTIONS: ReadonlyArray<{
  value: ProductCollection;
  label: string;
}> = [
  { value: ProductCollection.SNEAKERS, label: "Sneakers" },
  { value: ProductCollection.RUNNING, label: "Running" },
  { value: ProductCollection.BOOTS, label: "Boots" },
  { value: ProductCollection.CASUAL, label: "Casual" },
  { value: ProductCollection.LIMITED_DROP, label: "Limited Drop" },
];

export const CURATED_COLORWAYS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#F5F5F4" },
  { name: "Cream", hex: "#E7E5D8" },
  { name: "Grey", hex: "#78716C" },
  { name: "Brown", hex: "#7C5234" },
  { name: "Navy", hex: "#1E293B" },
  { name: "Burgundy", hex: "#6B1D2F" },
  { name: "Olive", hex: "#4D5D3B" },
];

export interface ProfileFormState {
  memberNick: string;
  memberPhone: string;
  memberAddress: string;
  memberDesc: string;
}

export interface FitPreferencesFormState {
  memberPreferredSize: number | null;
  memberPreferredCollections: ProductCollection[];
  memberPreferredColors: string[];
}
