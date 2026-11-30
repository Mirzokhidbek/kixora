import type { SavedAddress, SavedAddressInput } from "../../../lib/types/account";

export interface ShippingForm {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  note: string;
}

/** Returns an error message, or "" when the form is valid (mirrors server validation) */
export function validateShipping(form: ShippingForm): string {
  if (form.fullName.trim().length < 2) return "Please enter the recipient's full name.";
  if (!/^\+?[0-9\s()-]{7,20}$/.test(form.phone.trim())) return "Please enter a valid phone number.";
  if (form.address.trim().length < 5) return "Please enter the full street address.";
  if (!form.city.trim()) return "Please enter the city.";
  return "";
}

/** Fills the checkout form from an address book entry (keeps the courier note) */
export function fromSavedAddress(a: SavedAddress, note = ""): ShippingForm {
  return { fullName: a.recipient, phone: a.phone, address: a.address, city: a.city, postalCode: a.postalCode || "", note };
}

/** Checkout form -> address book entry */
export function toSavedAddress(form: ShippingForm): SavedAddressInput {
  return {
    recipient: form.fullName.trim(),
    phone: form.phone.trim(),
    city: form.city.trim(),
    address: form.address.trim(),
    postalCode: form.postalCode.trim(),
  };
}

/** True when the form holds exactly this saved address */
export function sameAddress(form: ShippingForm, a: SavedAddress): boolean {
  const eq = (x: string | undefined, y: string | undefined) => (x || "").trim().toLowerCase() === (y || "").trim().toLowerCase();
  return eq(form.fullName, a.recipient) && eq(form.phone, a.phone) && eq(form.city, a.city) && eq(form.address, a.address) && eq(form.postalCode, a.postalCode);
}

/** Single address line stored on the order */
export function formatAddress(form: ShippingForm): string {
  const zip = form.postalCode.trim() ? `, ${form.postalCode.trim()}` : "";
  return `${form.city.trim()}, ${form.address.trim()}${zip}`;
}
