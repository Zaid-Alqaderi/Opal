import { describe, expect, it } from "vitest";
import {
  JD_PER_REDEMPTION_UNIT,
  POINTS_PER_JD,
  POINTS_REDEMPTION_UNIT,
  WELCOME_BONUS_POINTS,
} from "@/constants/loyalty";
import { dict } from "@/i18n";
import { computeTier } from "@/lib/server/db/helpers";
import { formatPrice, translateTier } from "@/lib/utils/format";

function collectLeafPaths(obj: unknown, prefix = ""): string[] {
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) =>
      collectLeafPaths(item, `${prefix}[${idx}]`)
    );
  }
  if (obj !== null && typeof obj === "object") {
    return Object.entries(obj).flatMap(([k, v]) =>
      collectLeafPaths(v, prefix ? `${prefix}.${k}` : k)
    );
  }
  return [prefix];
}

function getValueByPath(obj: unknown, path: string): unknown {
  const tokens = path.replace(/\[(\d+)\]/g, ".$1").split(".");
  let current: unknown = obj;
  for (const token of tokens) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[token];
  }
  return current;
}

describe("formatPrice & Jordanian Dinar formatting", () => {
  it("formats prices with 3 decimal places and JD suffix", () => {
    expect(formatPrice(0)).toBe("0.000 JD");
    expect(formatPrice(110)).toBe("110.000 JD");
    expect(formatPrice(1250.5)).toBe("1,250.500 JD");
  });

  it("translates loyalty tiers accurately in EN and AR", () => {
    expect(translateTier("Pearl", "en")).toBe("Pearl");
    expect(translateTier("Emerald", "en")).toBe("Emerald");
    expect(translateTier("Opal Royal", "en")).toBe("Opal Royal");

    expect(translateTier("Pearl", "ar")).toBe("لؤلؤة");
    expect(translateTier("Emerald", "ar")).toBe("زمرد");
    expect(translateTier("Opal Royal", "ar")).toBe("أوبال الملكي");
  });
});

describe("loyalty constants and tier thresholds", () => {
  it("keeps expected loyalty ratios and welcome bonus", () => {
    expect(POINTS_PER_JD).toBe(1);
    expect(POINTS_REDEMPTION_UNIT).toBe(100);
    expect(JD_PER_REDEMPTION_UNIT).toBe(5);
    expect(WELCOME_BONUS_POINTS).toBe(150);
  });

  it("computes loyalty tiers at boundary thresholds", () => {
    expect(computeTier(0)).toBe("Pearl");
    expect(computeTier(999)).toBe("Pearl");
    expect(computeTier(1000)).toBe("Emerald");
    expect(computeTier(4999)).toBe("Emerald");
    expect(computeTier(5000)).toBe("Opal Royal");
  });
});

describe("i18n EN / AR dictionary parity", () => {
  it("contains identical non-empty keys across en and ar dictionaries", () => {
    const enPaths = collectLeafPaths(dict.en).sort();
    const arPaths = collectLeafPaths(dict.ar).sort();

    expect(arPaths).toEqual(enPaths);

    for (const keyPath of enPaths) {
      const enVal = getValueByPath(dict.en, keyPath);
      const arVal = getValueByPath(dict.ar, keyPath);
      expect(typeof enVal).toBe("string");
      expect(typeof arVal).toBe("string");
      expect(String(enVal).trim().length).toBeGreaterThan(0);
      expect(String(arVal).trim().length).toBeGreaterThan(0);
    }
  });
});
