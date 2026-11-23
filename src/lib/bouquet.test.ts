import { describe, expect, it } from "vitest";
import {
  BOUQUET_PRESETS,
  DEFAULT_BOUQUET_CONFIG,
  arrangeFlowers,
  calculateBouquetPrice,
  clampFlowersToStyle,
  getStyleSpec,
  totalStems,
} from "./bouquet";

describe("bouquet domain helpers", () => {
  it("counts total stems accurately", () => {
    expect(totalStems(DEFAULT_BOUQUET_CONFIG.flowers)).toBe(15);
    expect(totalStems([])).toBe(0);
  });

  it("calculates live price breakdown including style, flowers, wrapper and ribbon add-ons", () => {
    const price = calculateBouquetPrice(DEFAULT_BOUQUET_CONFIG);
    expect(price.basePrice).toBe(28); // korean-fan
    expect(price.wrapperAddOn).toBe(6); // embossed-floral
    expect(price.ribbonAddOn).toBe(0); // satin
    expect(price.flowersPrice).toBeGreaterThan(0);
    expect(price.total).toBe(price.basePrice + price.flowersPrice + price.wrapperAddOn + price.ribbonAddOn);
  });

  it("clamps stems cleanly when switching to petite style", () => {
    const clamped = clampFlowersToStyle(DEFAULT_BOUQUET_CONFIG.flowers, "petite");
    expect(totalStems(clamped)).toBe(getStyleSpec("petite").maxStems);
  });

  it("arranges fillers into back slots before focals and stays deterministic per seed", () => {
    const placedA = arrangeFlowers(DEFAULT_BOUQUET_CONFIG);
    const placedB = arrangeFlowers(DEFAULT_BOUQUET_CONFIG);
    expect(placedA.length).toBe(15);
    expect(placedA.map((p) => p.flowerId)).toEqual(placedB.map((p) => p.flowerId));

    const fillerTiers = placedA
      .filter((p) => p.flowerId === "lavender" || p.flowerId === "eucalyptus")
      .map((p) => p.pose.tier);
    expect(fillerTiers.every((t) => t === "back")).toBe(true);
  });

  it("keeps all presets within their style stem limits", () => {
    for (const preset of BOUQUET_PRESETS) {
      const style = getStyleSpec(preset.config.styleId);
      const count = totalStems(preset.config.flowers);
      expect(count).toBeGreaterThanOrEqual(style.minStems);
      expect(count).toBeLessThanOrEqual(style.maxStems);
    }
  });
});
