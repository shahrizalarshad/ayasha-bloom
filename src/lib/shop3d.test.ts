import { describe, expect, it } from "vitest";
import {
  buildDemoShowcaseEvents,
  buildEventForStatus,
  computeOrderUrgency,
  filterOrdersForStation,
  firstNameOnly,
  malaysiaTimePreset,
  matchProductVariant,
  statusToStage,
  type ShopOrderCard,
} from "./shop3d";

const makeOrder = (overrides: Partial<ShopOrderCard> = {}): ShopOrderCard => ({
  id: "ord-1",
  orderNo: "AB-1050",
  firstName: "Aina",
  design: "Rose Bouquet",
  variant: "rose-bouquet",
  dueDate: "2026-12-01",
  dueLabel: "Today",
  urgency: "today",
  fulfilment: "pickup",
  status: "inquiry",
  stage: 0,
  source: "katalog",
  hasCardMessage: true,
  cardPreview: "Happy Birthday!",
  hasDeposit: false,
  isPaid: false,
  updatedAt: "2026-12-01T10:00:00+08:00",
  ...overrides,
});

describe("shop3d domain helpers", () => {
  it("maps every DB order_status onto the 5 live Order Board columns", () => {
    expect(statusToStage("inquiry")).toBe(0);
    expect(statusToStage("quotation")).toBe(0);
    expect(statusToStage("confirmed")).toBe(1);
    expect(statusToStage("assembly")).toBe(2);
    expect(statusToStage("siap")).toBe(3);
    expect(statusToStage("dihantar")).toBe(4);
    expect(statusToStage("selesai")).toBe(4);
    expect(statusToStage("batal")).toBe(4);
  });

  it("extracts privacy-safe first names and strips honorifics", () => {
    expect(firstNameOnly("Aina Sofea binti Ahmad")).toBe("Aina");
    expect(firstNameOnly("Puan Farah Nadia")).toBe("Farah");
    expect(firstNameOnly("Encik Hafizuddin")).toBe("Hafizuddin");
    expect(firstNameOnly("   ")).toBe("Guest");
    expect(firstNameOnly("Verylongfirstnamebeyondfourteen").length).toBe(14);
  });

  it("matches real product names and slugs to 3D brick bouquet/box variants", () => {
    expect(matchProductVariant("Petite Flower Box")).toBe("petite-flower-box");
    expect(matchProductVariant("Kotak Bunga Wild")).toBe("wild-flower-box");
    expect(matchProductVariant("Thumbelina Mini")).toBe("thumbelina-bouquet");
    expect(matchProductVariant("Wild Flower Luxe")).toBe("wild-flower-bouquet");
    expect(matchProductVariant("Sunflower / Wildflower Bouquet")).toBe("wild-flower-bouquet");
    expect(matchProductVariant("Classic Rose Bouquet")).toBe("rose-bouquet");
    expect(matchProductVariant("Blush Pink Charm")).toBe("pink-bouquet");
    expect(matchProductVariant("Orchid Bouquet")).toBe("pink-bouquet");
    expect(matchProductVariant("Peony Bouquet")).toBe("flower-bouquet");
    expect(matchProductVariant("Custom Mix")).toBe("flower-bouquet");
  });

  it("computes due urgency accurately and ignores overdue on completed orders", () => {
    expect(computeOrderUrgency("2026-11-30", "assembly", "2026-12-01")).toEqual({
      urgency: "overdue",
      dueLabel: "OVERDUE",
    });
    expect(computeOrderUrgency("2026-11-30", "selesai", "2026-12-01")).toEqual({
      urgency: "upcoming",
      dueLabel: "30 Nov",
    });
    expect(computeOrderUrgency("2026-12-01", "confirmed", "2026-12-01")).toEqual({
      urgency: "today",
      dueLabel: "Today",
    });
    expect(computeOrderUrgency("2026-12-02", "confirmed", "2026-12-01")).toEqual({
      urgency: "tomorrow",
      dueLabel: "Tomorrow",
    });
    expect(computeOrderUrgency("2026-12-05", "confirmed", "2026-12-01")).toEqual({
      urgency: "upcoming",
      dueLabel: "5 Dec",
    });
  });

  it("filters orders accurately for each interactive 3D station", () => {
    const orders = [
      makeOrder({ id: "1", status: "inquiry" }),
      makeOrder({ id: "2", status: "confirmed" }),
      makeOrder({ id: "3", status: "assembly" }),
      makeOrder({ id: "4", status: "siap" }),
      makeOrder({ id: "5", status: "batal" }),
    ];
    expect(filterOrdersForStation(orders, "counter").map((o) => o.id)).toEqual(["1"]);
    expect(filterOrdersForStation(orders, "stock").map((o) => o.id)).toEqual(["2"]);
    expect(filterOrdersForStation(orders, "assembly").map((o) => o.id)).toEqual(["2", "3"]);
    expect(filterOrdersForStation(orders, "wrapping").map((o) => o.id)).toEqual(["3", "4"]);
    expect(filterOrdersForStation(orders, "ready").map((o) => o.id)).toEqual(["4"]);
    expect(filterOrdersForStation(orders, "board").map((o) => o.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("maps Malaysian local hours to the right lighting atmosphere presets", () => {
    expect(malaysiaTimePreset(new Date("2026-12-01T08:30:00+08:00")).preset).toBe("morning");
    expect(malaysiaTimePreset(new Date("2026-12-01T13:00:00+08:00")).preset).toBe("noon");
    expect(malaysiaTimePreset(new Date("2026-12-01T17:45:00+08:00")).preset).toBe("golden");
    expect(malaysiaTimePreset(new Date("2026-12-01T19:15:00+08:00")).preset).toBe("dusk");
    expect(malaysiaTimePreset(new Date("2026-12-01T22:30:00+08:00")).preset).toBe("night");
  });

  it("generates pickup vs rider choreography events based on fulfilment method", () => {
    const pickupEv = buildEventForStatus("dihantar", makeOrder({ fulfilment: "pickup" }), {
      id: "e1",
      createdAt: "2026-12-01T11:00:00+08:00",
    });
    expect(pickupEv.kind).toBe("pickup_handover");
    expect(pickupEv.actor).toBe("aisyah");

    const riderEv = buildEventForStatus("dihantar", makeOrder({ fulfilment: "hantar" }), {
      id: "e2",
      createdAt: "2026-12-01T11:05:00+08:00",
    });
    expect(riderEv.kind).toBe("rider_handover");
    expect(riderEv.actor).toBe("shah");

    const demo = buildDemoShowcaseEvents([]);
    expect(demo).toHaveLength(7);
    expect(demo.some((e) => e.kind === "pickup_handover")).toBe(true);
    expect(demo.some((e) => e.kind === "rider_handover")).toBe(true);
  });
});
