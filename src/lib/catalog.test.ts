import { describe, expect, it } from "vitest";
import {
  getHolidayState,
  WRAP_COLORS,
  addDays,
  catalogIgDmTemplate,
  catalogWhatsAppMessage,
  customOrderWhatsAppMessage,
  depositAmount,
  findEarliestAvailableDate,
  getProductAuditMeta,
  plateBandWord,
  productJsonLd,
  productMetaDescription,
  slugify,
  toRoman,
} from "./catalog";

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
    expect(
      findEarliestAvailableDate("2026-11-25", "2026-12-05", [
        "2026-11-25",
        "2026-11-26",
      ]),
    ).toBe("2026-11-27");
  });
  it("pulangkan null jika semua tarikh penuh", () => {
    expect(
      findEarliestAvailableDate("2026-11-25", "2026-11-26", [
        "2026-11-25",
        "2026-11-26",
      ]),
    ).toBeNull();
  });
});

describe("catalogue audit helpers", () => {
  it("mempunyai 5 warna wrap tetap mengikut audit", () => {
    expect(WRAP_COLORS.map((w) => [w.name, w.hex])).toEqual([
      ["Blush", "#F4C2C2"],
      ["Navy", "#1E293B"],
      ["Black", "#18181B"],
      ["White", "#FFFFFF"],
      ["Hot Pink", "#EC4899"],
    ]);
  });

  it("mengembalikan saiz anggaran dan nota add-on tepat untuk semua 7 produk", () => {
    expect(
      getProductAuditMeta({ name: "Peony Bouquet", slug: "flower-bouquet" }),
    ).toEqual({
      kind: "bouquet",
      sizeCm: "~35 cm",
      hasPlushieNote: false,
      isThumbelina: false,
    });
    expect(
      getProductAuditMeta({ name: "Orchid Bouquet", slug: "pink-bouquet" })
        .sizeCm,
    ).toBe("~35 cm");
    expect(
      getProductAuditMeta({
        name: "Sunflower / Wildflower Bouquet",
        slug: "wild-flower-bouquet",
      }).sizeCm,
    ).toBe("~35 cm");
    expect(
      getProductAuditMeta({
        name: "Thumbelina Bouquet",
        slug: "thumbelina-bouquet",
      }),
    ).toEqual({
      kind: "bouquet",
      sizeCm: "~45 cm",
      hasPlushieNote: true,
      isThumbelina: true,
    });
    expect(
      getProductAuditMeta({ name: "Rose Bouquet", slug: "rose-bouquet" }),
    ).toEqual({
      kind: "bouquet",
      sizeCm: "~35 cm",
      hasPlushieNote: true,
      isThumbelina: false,
    });
    expect(
      getProductAuditMeta({ name: "Wild Flower Box", slug: "wild-flower-box" }),
    ).toEqual({
      kind: "box",
      sizeCm: "~18 × 22 cm",
      hasPlushieNote: false,
      isThumbelina: false,
    });
    expect(
      getProductAuditMeta({
        name: "Petite Flower Box",
        slug: "petite-flower-box",
      }),
    ).toEqual({
      kind: "box",
      sizeCm: "~15 × 18 cm",
      hasPlushieNote: false,
      isThumbelina: false,
    });
  });

  it("menjana mesej WhatsApp pra-isi dan templat IG DM dwibahasa", () => {
    const waEn = catalogWhatsAppMessage("Peony Bouquet", "RM100.00", "en");
    expect(waEn).toContain("Peony Bouquet (RM100.00)");
    expect(waEn).toContain("Blush / Navy / Black / White / Hot Pink");
    expect(waEn).toContain("Bangi / Putrajaya");

    const waMs = catalogWhatsAppMessage("Orchid Bouquet", "RM100.00", "ms");
    expect(waMs).toContain("Orchid Bouquet (RM100.00)");
    expect(waMs).toContain("Teddy Bear");
    expect(waMs).not.toContain("Gerbera");
    expect(waMs).toContain("minimum 7 hari dari hari ini");
    expect(waMs).toContain("tulis sendiri");
    expect(waEn).toContain("at least 7 days from today");
    expect(waEn).toContain("Free wish card included");
    expect(waEn).not.toContain("wish card message");
    expect(catalogWhatsAppMessage("X", "RM1", "en", 3)).toContain(
      "at least 3 days",
    );
    expect(catalogWhatsAppMessage("X", "RM1", "en", 0)).toContain(
      "Date needed: ",
    );

    const igMs = catalogIgDmTemplate("Thumbelina Bouquet", "RM249.00", "ms");
    expect(igMs).toContain("@ayasha.blooms");
    expect(igMs).toContain("Thumbelina Bouquet (RM249.00)");

    expect(customOrderWhatsAppMessage("en")).toContain("custom brick flower");
    expect(customOrderWhatsAppMessage("ms")).toContain(
      "custom order bunga blok",
    );
  });
});

describe("catalogue product SEO", () => {
  const p = {
    name: "Peony Bouquet",
    slug: "flower-bouquet",
    description: "Peach peonies </script> and daisies.",
    price: 100,
    price_from: false,
    image_path: "products/x/1.jpg",
  };

  it("meta description names brick flowers, price and fulfilment, within 300 chars", () => {
    const d = productMetaDescription(p);
    expect(d).toContain("Peony Bouquet");
    expect(d).toContain("brick flowers");
    expect(d).toContain("RM100");
    expect(d).toContain("Lalamove");
    expect(d.length).toBeLessThanOrEqual(300);
    expect(
      productMetaDescription({
        ...p,
        price_from: true,
        description: "x".repeat(800),
      }).length,
    ).toBeLessThanOrEqual(300);
  });

  it("JSON-LD is a pre-order Product in MYR and cannot close the script tag", () => {
    const raw = productJsonLd(p, true);
    expect(raw).not.toContain("</script>");
    const data = JSON.parse(raw);
    expect(data["@type"]).toBe("Product");
    expect(data.url).toBe("https://ayashablooms.com/catalog/flower-bouquet");
    expect(data.offers.priceCurrency).toBe("MYR");
    expect(data.offers.price).toBe("100.00");
    expect(data.offers.availability).toBe("https://schema.org/PreOrder");
    expect(JSON.parse(productJsonLd(p, false)).offers.availability).toBe(
      "https://schema.org/OutOfStock",
    );
  });
});

describe("magazine plate helpers", () => {
  it("band word", () => {
    expect(plateBandWord("Peony Bouquet")).toBe("Peony");
    expect(plateBandWord("Sunflower / Wildflower Bouquet")).toBe("Sunflower");
    expect(plateBandWord("Wild Flower Box")).toBe("WildFlower");
    expect(plateBandWord("Petite Flower Box")).toBe("Petite");
    expect(plateBandWord("Thumbelina Bouquet")).toBe("Thumbelina");
    expect(plateBandWord("Bouquet")).toBe("Blooms");
  });
  it("roman numerals", () => {
    expect([1, 2, 3, 4, 5, 9, 12].map(toRoman)).toEqual([
      "I",
      "II",
      "III",
      "IV",
      "V",
      "IX",
      "XII",
    ]);
  });
});

describe("getHolidayState (Mod Cuti)", () => {
  const base = {
    holiday_mode: true,
    holiday_start: null,
    holiday_end: null,
    holiday_message_en: null,
    holiday_message_ms: null,
  };

  it("is off when the switch is off, whatever the dates", () => {
    const h = getHolidayState(
      {
        ...base,
        holiday_mode: false,
        holiday_start: "2026-12-01",
        holiday_end: "2027-01-01",
      },
      "2026-12-15",
    );
    expect(h.active).toBe(false);
    expect(h.upcoming).toBe(false);
  });

  it("is active with no dates until switched off", () => {
    expect(getHolidayState(base, "2026-12-15").active).toBe(true);
  });

  it("waits for the start day, then closes, then reopens by itself", () => {
    const s = {
      ...base,
      holiday_start: "2026-12-20",
      holiday_end: "2027-01-02",
    };
    expect(getHolidayState(s, "2026-12-19")).toMatchObject({
      active: false,
      upcoming: true,
    });
    expect(getHolidayState(s, "2026-12-20")).toMatchObject({
      active: true,
      upcoming: false,
      reopen: "2027-01-02",
    });
    expect(getHolidayState(s, "2027-01-01").active).toBe(true);
    expect(getHolidayState(s, "2027-01-02")).toMatchObject({
      active: false,
      upcoming: false,
    });
  });

  it("picks the message in the page language and falls back to the other one", () => {
    const s = {
      ...base,
      holiday_message_en: " Back soon ",
      holiday_message_ms: "Kami bercuti",
    };
    expect(getHolidayState(s, "2026-12-15", "en").message).toBe("Back soon");
    expect(getHolidayState(s, "2026-12-15", "ms").message).toBe("Kami bercuti");
    expect(
      getHolidayState(
        { ...base, holiday_message_en: "Back soon" },
        "2026-12-15",
        "ms",
      ).message,
    ).toBe("Back soon");
    expect(getHolidayState(base, "2026-12-15").message).toBeNull();
  });
});
