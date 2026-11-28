export function sanitizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatVisaNumber(value: string): string {
  const digits = sanitizeDigits(value).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function isValidLuhn(cardNumber: string): boolean {
  const digits = sanitizeDigits(cardNumber);
  if (digits.length !== 16) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number.parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateVisaDetails(input: {
  cardHolder: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}): { ok: boolean; error?: string; last4?: string } {
  const holder = input.cardHolder.trim();
  const digits = sanitizeDigits(input.cardNumber);
  const cvvDigits = sanitizeDigits(input.cvv);

  if (holder.length < 2) {
    return { ok: false, error: "Please enter the cardholder name on your Visa card." };
  }
  if (!digits.startsWith("4")) {
    return {
      ok: false,
      error: "Only Visa cards (starting with 4) are accepted for card payment.",
    };
  }
  if (!isValidLuhn(digits)) {
    return {
      ok: false,
      error: "Please enter a valid 16-digit Visa card number.",
    };
  }
  const expMatch = /^(\d{2})\/(\d{2})$/.exec(input.expiry.trim());
  if (!expMatch) {
    return { ok: false, error: "Enter expiry date in MM/YY format." };
  }
  const month = Number.parseInt(expMatch[1], 10);
  const year = 2000 + Number.parseInt(expMatch[2], 10);
  if (month < 1 || month > 12) {
    return { ok: false, error: "Expiry month must be between 01 and 12." };
  }
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { ok: false, error: "This Visa card has expired." };
  }
  if (cvvDigits.length !== 3) {
    return { ok: false, error: "Enter the 3-digit Visa security code (CVV)." };
  }

  return { ok: true, last4: digits.slice(-4) };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
