/**
 * WhatsApp number for an Indian mobile, as digits with the 91 country code (e.g. 919876543210).
 * Accepts any format: "98765 43210", "09876543210", "919876543210", "+91-98765-43210", "0091 98765 43210".
 * Every number is treated as Indian, so +91 is added when it is missing.
 */
export function indianWhatsAppNumber(phone: string | null | undefined) {
  const digits = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 10) return digits;
  return "91" + digits.slice(-10);
}
