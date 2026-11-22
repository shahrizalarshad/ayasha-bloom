import { describe, expect, it } from "vitest";
import { addDays, depositAmount, findEarliestAvailableDate, slugify } from "./catalog";

describe("slugify", () => {
  it("buat slug dari nama", () => {
    expect(slugify("Rose 12 Kuntum (Pink)!")).toBe("rose-12-kuntum-pink");
    expect(slugify("  Café — Mini  ")).toBe("cafe-mini");
    expect(slugify("!!!")).toBe("");
  });
});

describe("addDays", () => {
  it("lintas bulan", () => {
    expect(addDays("2026-11-29", 3)).toBe("2026-12-02");
  });
});

describe("depositAmount", () => {
  it("bundar ke atas", () => {
    expect(depositAmount(135, 50)).toBe(68);
    expect(depositAmount(100, 0)).toBe(0);
  });
});

describe("findEarliestAvailableDate", () => {
  it("langkau tarikh tutup dan penuh", () => {
    expect(findEarliestAvailableDate("2026-11-25", "2026-12-05", ["2026-11-25", "2026-11-26"])).toBe("2026-11-27");
  });
  it("pulangkan null jika semua tarikh penuh", () => {
    expect(findEarliestAvailableDate("2026-11-25", "2026-11-26", ["2026-11-25", "2026-11-26"])).toBeNull();
  });
});
