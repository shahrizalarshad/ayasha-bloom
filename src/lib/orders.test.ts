import { describe, expect, it } from "vitest";
import {
  defaultWhatsAppKind,
  formatDate,
  formatRM,
  normalizePhone,
  orderWhatsAppMessage,
  parseAmount,
  smartWhatsAppMessage,
  todayMY,
  whatsAppLink,
} from "./orders";

describe("normalizePhone", () => {
  it("tukar format tempatan ke 60...", () => {
    expect(normalizePhone("012-345 6789")).toBe("60123456789");
    expect(normalizePhone("+60 12 345 6789")).toBe("60123456789");
    expect(normalizePhone("60123456789")).toBe("60123456789");
    expect(normalizePhone("123456789")).toBe("60123456789");
  });
});

describe("todayMY", () => {
  it("guna waktu Malaysia (UTC+8)", () => {
    expect(todayMY(new Date("2026-11-22T17:00:00Z"))).toBe("2026-11-23");
    expect(todayMY(new Date("2026-11-22T15:59:00Z"))).toBe("2026-11-22");
  });
});

describe("format", () => {
  it("formatRM", () => {
    expect(formatRM(1234.5)).toBe("RM1,234.50");
    expect(formatRM("80")).toBe("RM80.00");
  });
  it("formatDate", () => {
    expect(formatDate("2026-11-22")).toBe("22 Nov 2026");
    expect(formatDate("2026-08-01")).toBe("1 Aug 2026");
    expect(formatDate("2026-08-01", "ms")).toBe("1 Ogo 2026");
  });
});

describe("parseAmount", () => {
  it("baca nilai borang", () => {
    expect(parseAmount("150")).toBe(150);
    expect(parseAmount("1,200.555")).toBe(1200.56);
    expect(parseAmount("")).toBe(0);
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
});

describe("mesej WhatsApp", () => {
  const order = {
    order_no: "AB-1001",
    customer_name: "Aina",
    design: "Rose 12",
    details: "Warna merah jambu",
    card_message: "Selamat hari jadi",
    due_date: "2026-11-25",
    fulfilment: "hantar" as const,
    delivery_address: "Shah Alam",
    item_price: 150,
    delivery_fee: 15,
    total: 165,
    paid: 80,
    balance: 85,
    status: "confirmed" as const,
  };

  it("ada butiran utama (lalai EN)", () => {
    const msg = orderWhatsAppMessage(order);
    expect(msg).toContain("Ayasha Blooms.");
    expect(msg).toContain("Order no.: AB-1001");
    expect(msg).toContain("Total: RM165.00");
    expect(msg).toContain("Balance: RM85.00");
    expect(msg).toContain("Address: Shah Alam");
    expect(msg).toContain("Status: Confirmed (deposit)");
    expect(msg).toContain("Delivery (runner / Lalamove / Grab)");
  });

  it("boleh dalam Bahasa Melayu", () => {
    const msg = orderWhatsAppMessage(order, "ms");
    expect(msg).toContain("Ayasha Blooms.");
    expect(msg).toContain("No. order: AB-1001");
    expect(msg).toContain("Jumlah: RM165.00");
    expect(msg).toContain("Baki: RM85.00");
    expect(msg).toContain("Alamat: Shah Alam");
  });

  it("link wa.me dikod dengan betul", () => {
    const link = whatsAppLink("012-345 6789", "Salam & terima kasih");
    expect(link).toBe("https://wa.me/60123456789?text=Salam%20%26%20terima%20kasih");
  });

  it("templat WhatsApp kontekstual ikut status", () => {
    expect(defaultWhatsAppKind("inquiry")).toBe("quote");
    expect(defaultWhatsAppKind("siap")).toBe("ready");
    expect(defaultWhatsAppKind("dihantar")).toBe("tracking");
    expect(defaultWhatsAppKind("assembly")).toBe("summary");

    const quote = smartWhatsAppMessage(order, "quote", "en", {
      deposit_percent: 50,
      bank_name: "Maybank",
      bank_account_no: "512345678910",
    });
    expect(quote).toContain("RM83.00");
    expect(quote).toContain("Maybank · 512345678910");

    const ready = smartWhatsAppMessage(order, "ready", "ms");
    expect(ready).toContain("lulus semakan QC");
    expect(ready).toContain("RM85.00");

    const tracking = smartWhatsAppMessage({ ...order, tracking_no: "JNT12345" }, "tracking", "en");
    expect(tracking).toContain("Tracking no.: JNT12345");
  });
});

describe("profit helpers", () => {
  it("kira margin", async () => {
    const { marginPercent } = await import("./orders");
    expect(marginPercent(45, 150)).toBe(30);
    expect(marginPercent("-10", "100")).toBe(-10);
    expect(marginPercent(10, 0)).toBeNull();
  });

  it("baca dan format bulan", async () => {
    const { parseMonth, monthRange, formatMonth } = await import("./orders");
    expect(parseMonth("2026-11")).toBe("2026-11");
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("nov")).toBeNull();
    expect(monthRange("2026-11")).toEqual({ from: "2026-11-01", to: "2026-12-01" });
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2027-01-01" });
    expect(formatMonth("2026-11-01", "en")).toBe("Nov 2026");
    expect(formatMonth("2026-08", "ms")).toBe("Ogo 2026");
  });
});
