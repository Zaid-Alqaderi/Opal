import { describe, expect, it } from "vitest";
import {
  formatVisaNumber,
  isValidLuhn,
  sanitizeDigits,
  slugify,
  validateVisaDetails,
} from "@/lib/utils/validation";

describe("card & slug validation utilities", () => {
  it("sanitizes non-digits and groups Visa numbers in 4s", () => {
    expect(sanitizeDigits("4111-1111 1111-1111")).toBe("4111111111111111");
    expect(formatVisaNumber("4111111111111111")).toBe("4111 1111 1111 1111");
  });

  it("validates Luhn checksum strictly for 16-digit cards", () => {
    expect(isValidLuhn("4111 1111 1111 1111")).toBe(true);
    expect(isValidLuhn("4111 1111 1111 1112")).toBe(false);
    expect(isValidLuhn("4111")).toBe(false);
  });

  it("validates complete Visa card details and rejects invalid inputs", () => {
    const valid = validateVisaDetails({
      cardHolder: "Layla Al-Mansoor",
      cardNumber: "4111 1111 1111 1111",
      expiry: "12/30",
      cvv: "123",
    });
    expect(valid).toEqual({ ok: true, last4: "1111" });

    expect(
      validateVisaDetails({
        cardHolder: "Layla",
        cardNumber: "5500 0000 0000 0004",
        expiry: "12/30",
        cvv: "123",
      }).ok
    ).toBe(false);

    expect(
      validateVisaDetails({
        cardHolder: "Layla",
        cardNumber: "4111 1111 1111 1111",
        expiry: "01/20",
        cvv: "123",
      }).ok
    ).toBe(false);

    expect(
      validateVisaDetails({
        cardHolder: "Layla",
        cardNumber: "4111 1111 1111 1111",
        expiry: "12/30",
        cvv: "12",
      }).ok
    ).toBe(false);
  });

  it("creates clean URL slugs", () => {
    expect(slugify("Rolex Datejust 41 — Gold & Steel")).toBe(
      "rolex-datejust-41-gold-steel"
    );
  });
});
