/**
 * Validates and normalizes Indian mobile phone numbers to E.164 `+91XXXXXXXXXX` format.
 * Accepts formats such as:
 * - 9876543210
 * - 09876543210
 * - 919876543210
 * - +91 98765 43210
 * - +91-98765-43210
 */
export interface PhoneValidationResult {
  valid: boolean;
  normalized: string | null;
  error?: string;
}

export function normalizeIndianPhone(input: string | number | null | undefined): string | null {
  if (input === null || input === undefined) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  // Strip everything except digits and leading '+'
  let digits = raw.replace(/\D/g, "");

  // Handle country code / trunk prefix
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  } else if (digits.length === 13 && digits.startsWith("091")) {
    digits = digits.slice(3);
  }

  // Indian mobile numbers are 10 digits starting with 6, 7, 8, or 9
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }

  return `+91${digits}`;
}

export function validateIndianPhone(input: string | number | null | undefined): PhoneValidationResult {
  const normalized = normalizeIndianPhone(input);
  if (!normalized) {
    return {
      valid: false,
      normalized: null,
      error: "Enter a valid 10-digit Indian mobile number starting with 6-9.",
    };
  }
  return { valid: true, normalized };
}

export function isValidIndianPhone(input: string | number | null | undefined): boolean {
  return normalizeIndianPhone(input) !== null;
}

export function formatIndianPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return "";
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return phone;
  const digits = normalized.slice(3);
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function toWhatsAppDigits(phone: string | null | undefined): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) {
    return String(phone ?? "").replace(/\D/g, "");
  }
  return normalized.replace(/^\+/, "");
}
