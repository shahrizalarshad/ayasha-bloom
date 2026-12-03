import type * as THREE_NS from "three";
import { people } from "./lib/index.js";
import type { CarParkingBay, CrowdDensityMode, MotoParkingBay, ShopTrafficController, VehicleArrivalNotice } from "./traffic";

const PI = Math.PI;

export type CustomerEmoteKind = "heart" | "camera" | "chat" | "bag";

export type LoungeSeatAnchor = {
  id: string;
  x: number;
  z: number;
  seatH: number;
  face: number;
  approachX: number;
  approachZ: number;
  gatewayNode: PublicNodeId;
};

export type PooledCustomer = {
  id: number;
  presetIndex: number;
  group: THREE_NS.Group;
  bag: THREE_NS.Group;
  canSit: boolean;
  label?: string;
  umbrella?: THREE_NS.Group;
  emote?: {
    sprite: THREE_NS.Sprite;
    setKind: (kind: CustomerEmoteKind) => void;
  };
};

export type CustomerFollowInfo = {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  label: string;
  boardedVehicle: { kind: "car" | "moto"; vehicleId: number } | null;
};

export type PublicNodeId =
  | "street_left"
  | "paving_l"
  | "paving_mid_l"
  | "paving_mid_r"
  | "paving_r"
  | "corner_out"
  | "street_side_mid"
  | "street_side_far"
  | "walkway_l"
  | "walkway_front_l"
  | "walkway_front_r"
  | "walkway_r"
  | "door_out"
  | "door_in"
  | "foyer"
  | "aisle_disp_front"
  | "aisle_disp_mid"
  | "aisle_disp_west"
  | "aisle_disp_back"
  | "aisle_center"
  | "aisle_north"
  | "aisle_lounge_entry"
  | "aisle_lounge_mid"
  | "aisle_lounge_back"
  | "counter_hub";

export type PublicWaypoint = { x: number; z: number; face?: number };

export const PUBLIC_NODES: Record<PublicNodeId, PublicWaypoint> = {
  // Exterior sidewalk & paving (wraps cleanly around columns at x=-6.1, 0, +6.1, z=2.4)
  street_left: { x: -17.5, z: 3.7 },
  paving_l: { x: -7.2, z: 3.9 },
  paving_mid_l: { x: -1.35, z: 3.9 },
  paving_mid_r: { x: 1.35, z: 3.9 },
  paving_r: { x: 4.15, z: 3.95 },
  corner_out: { x: 7.55, z: 3.5 },
  street_side_mid: { x: 7.55, z: -4.2 },
  street_side_far: { x: 7.55, z: -22.0 },
  walkway_l: { x: -3.25, z: 1.65 },
  walkway_front_l: { x: -0.75, z: 1.65 },
  walkway_front_r: { x: 0.75, z: 1.65 },
  walkway_r: { x: 3.3, z: 1.65 },
  // Open double entrance glass doors (x=0, z=+0.2)
  door_out: { x: 0.0, z: 1.35 },
  door_in: { x: 0.0, z: -1.15 },
  // Interior public front-of-house corridors (obstacle-free!)
  foyer: { x: 0.0, z: -2.35 },
  aisle_disp_front: { x: -1.5, z: -1.4 },
  aisle_disp_mid: { x: -2.55, z: -3.55 },
  aisle_disp_west: { x: -4.55, z: -2.85 },
  aisle_disp_back: { x: -2.75, z: -5.85 },
  aisle_center: { x: 0.65, z: -4.25 },
  aisle_north: { x: 0.72, z: -6.25 },
  aisle_lounge_entry: { x: 2.65, z: -1.45 },
  aisle_lounge_mid: { x: 3.85, z: -1.8 },
  aisle_lounge_back: { x: 3.65, z: -5.8 },
  counter_hub: { x: 2.75, z: -6.85 },
};

export const PUBLIC_EDGES: [PublicNodeId, PublicNodeId][] = [
  // Exterior street & paving loop
  ["street_left", "paving_l"],
  ["paving_l", "paving_mid_l"],
  ["paving_mid_l", "paving_mid_r"],
  ["paving_mid_r", "paving_r"],
  ["paving_r", "corner_out"],
  ["corner_out", "street_side_mid"],
  ["street_side_mid", "street_side_far"],
  // Five-foot way & door approaches (bypassing center column at x=0, z=2.4)
  ["paving_l", "walkway_l"],
  ["paving_mid_l", "walkway_front_l"],
  ["paving_mid_r", "walkway_front_r"],
  ["paving_r", "walkway_r"],
  ["walkway_l", "walkway_front_l"],
  ["walkway_front_l", "door_out"],
  ["walkway_front_r", "door_out"],
  ["walkway_front_r", "walkway_r"],
  // Front glass doorway
  ["door_out", "door_in"],
  ["door_in", "foyer"],
  // Display zone
  ["foyer", "aisle_disp_front"],
  ["aisle_disp_front", "aisle_disp_mid"],
  ["aisle_disp_mid", "aisle_disp_west"],
  ["aisle_disp_mid", "aisle_disp_back"],
  ["aisle_disp_back", "aisle_north"],
  // Center hall, lounge & counter
  ["foyer", "aisle_center"],
  ["aisle_center", "aisle_north"],
  ["aisle_north", "aisle_lounge_back"],
  ["aisle_lounge_back", "counter_hub"],
  ["aisle_north", "counter_hub"],
  ["foyer", "aisle_lounge_entry"],
  ["aisle_lounge_entry", "aisle_lounge_mid"],
];

const PUBLIC_ADJ: Record<PublicNodeId, PublicNodeId[]> = Object.fromEntries(
  (Object.keys(PUBLIC_NODES) as PublicNodeId[]).map((k) => [k, [] as PublicNodeId[]]),
) as Record<PublicNodeId, PublicNodeId[]>;
for (const [a, b] of PUBLIC_EDGES) {
  PUBLIC_ADJ[a].push(b);
  PUBLIC_ADJ[b].push(a);
}

export function nearestPublicNode(x: number, z: number): PublicNodeId {
  let best: PublicNodeId = "foyer";
  let bestD = Infinity;
  for (const id of Object.keys(PUBLIC_NODES) as PublicNodeId[]) {
    const n = PUBLIC_NODES[id];
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

export function findPublicPath(fromX: number, fromZ: number, targetNode: PublicNodeId): PublicWaypoint[] {
  const start = nearestPublicNode(fromX, fromZ);
  if (start === targetNode) return [PUBLIC_NODES[targetNode]];
  const queue: PublicNodeId[] = [start];
  const prev = new Map<PublicNodeId, PublicNodeId | null>([[start, null]]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetNode) break;
    for (const next of PUBLIC_ADJ[cur]) {
      if (!prev.has(next)) {
        prev.set(next, cur);
        queue.push(next);
      }
    }
  }
  if (!prev.has(targetNode)) return [PUBLIC_NODES[targetNode]];
  const ids: PublicNodeId[] = [];
  let p: PublicNodeId | null = targetNode;
  while (p) {
    ids.unshift(p);
    p = prev.get(p) ?? null;
  }
  return ids.slice(1).map((id) => PUBLIC_NODES[id]);
}

type ActivitySpotKind = "browse" | "photo" | "counter" | "window" | "pair_pose" | "pair_cam";

type ActivitySpot = {
  id: string;
  kind: ActivitySpotKind;
  x: number;
  z: number;
  face: number;
  gateway: PublicNodeId;
  minDur: number;
  maxDur: number;
};

const ACTIVITY_SPOTS: ActivitySpot[] = [
  { id: "spot_flower_wall", kind: "photo", x: -4.7, z: -2.45, face: -PI / 2, gateway: "aisle_disp_west", minDur: 4.5, maxDur: 8.0 },
  { id: "spot_flower_pose", kind: "pair_pose", x: -5.18, z: -2.45, face: PI / 2, gateway: "aisle_disp_west", minDur: 5.5, maxDur: 7.5 },
  { id: "spot_flower_cam", kind: "pair_cam", x: -3.55, z: -2.45, face: -PI / 2, gateway: "aisle_disp_mid", minDur: 5.5, maxDur: 7.5 },
  { id: "spot_plinth3", kind: "browse", x: -1.9, z: -2.55, face: -PI * 0.65, gateway: "aisle_disp_mid", minDur: 4.0, maxDur: 7.5 },
  { id: "spot_round_table_l", kind: "browse", x: -4.45, z: -3.75, face: 0.45, gateway: "aisle_disp_west", minDur: 4.0, maxDur: 7.0 },
  { id: "spot_round_table_r", kind: "browse", x: -2.95, z: -5.3, face: -1.15, gateway: "aisle_disp_back", minDur: 4.0, maxDur: 7.5 },
  { id: "spot_plinth2", kind: "browse", x: -0.45, z: -4.25, face: -PI * 0.65, gateway: "aisle_center", minDur: 3.5, maxDur: 6.5 },
  { id: "spot_gondola", kind: "browse", x: -4.1, z: -1.65, face: 0, gateway: "aisle_disp_front", minDur: 3.5, maxDur: 6.5 },
  { id: "spot_cabinet", kind: "photo", x: -1.8, z: -6.25, face: PI, gateway: "aisle_disp_back", minDur: 4.0, maxDur: 7.0 },
  { id: "spot_counter_1", kind: "counter", x: 2.38, z: -7.22, face: PI, gateway: "counter_hub", minDur: 4.5, maxDur: 7.5 },
  { id: "spot_counter_2", kind: "counter", x: 3.28, z: -7.22, face: PI, gateway: "counter_hub", minDur: 4.0, maxDur: 7.0 },
  { id: "spot_window_l", kind: "window", x: -3.2, z: 1.35, face: PI, gateway: "walkway_l", minDur: 2.5, maxDur: 4.5 },
  { id: "spot_aframe", kind: "window", x: 2.75, z: 2.0, face: -0.65, gateway: "walkway_r", minDur: 2.2, maxDur: 4.0 },
  { id: "spot_side_window", kind: "window", x: 7.35, z: -4.0, face: -PI / 2, gateway: "street_side_mid", minDur: 2.5, maxDur: 4.5 },
];

type CustomerAnimMode = "idle" | "walk" | "browse" | "photo" | "pose" | "sit" | "sit_phone" | "wave";

type TransportLink =
  | { kind: "foot"; exitNode: PublicNodeId }
  | { kind: "car"; vehicleId: number; bay: CarParkingBay; side: "driver" | "passenger" }
  | { kind: "moto"; vehicleId: number; bay: MotoParkingBay };

type ItineraryStep =
  | { kind: "spot"; spotId: string; anim: CustomerAnimMode; duration: number; receiveBag?: boolean; emote?: CustomerEmoteKind }
  | { kind: "seat"; seatId: string; anim: "sit" | "sit_phone"; duration: number; emote?: CustomerEmoteKind };

type CustomerAgentState = "offstage" | "walking_to_step" | "at_step" | "sitting" | "standing_up" | "exiting" | "boarding";

type ActiveCustomer = {
  pool: PooledCustomer;
  state: CustomerAgentState;
  transport: TransportLink;
  partnerId: number | null;
  itinerary: ItineraryStep[];
  currentStep: ItineraryStep | null;
  reservedSlotId: string | null;
  path: PublicWaypoint[];
  targetFace: number | null;
  animMode: CustomerAnimMode;
  activeSeatH: number;
  standFromX: number;
  standFromZ: number;
  standToX: number;
  standToZ: number;
  timer: number;
  hasBag: boolean;
  isInsideShop: boolean;
  holdingUmbrella: boolean;
  emoteTimer: number;
  emoteMaxDur: number;
  lastBoardedVehicle: { kind: "car" | "moto"; vehicleId: number } | null;
  baseSpeed: number;
  phaseOffset: number;
};

function groundYAt(x: number, z: number): number {
  // Raised concrete sidewalks (h = 0.08) along side street & opposite side
  if (x >= 6.3 && x <= 8.85 && z <= 3.6 && z >= -50) return 0.08;
  if (x >= 16.35 && x <= 18.85 && z <= 10 && z >= -50) return 0.08;
  if (z >= 17.6 && z <= 20.2) return 0.08;
  // Interior marble shop floor
  if (z < 0.1 && Math.abs(x) < 6.2) return 0.01;
  // Front five-foot-way tile / front apron paving
  if (z >= 0.1 && z <= 5.0 && x >= -34 && x <= 6.3) return 0.02;
  // Asphalt road & parking bays
  return 0.0;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > PI) out -= PI * 2;
  while (out < -PI) out += PI * 2;
  return out;
}

export type CrowdCallbacks = {
  onCustomerEnteredDoor?: () => void;
  onCustomerLeftCounter?: () => void;
};

/**
 * Orchestrates living ambient customers inside and outside Ayasha Blooms:
 * - Pre-allocated customer pool (zero runtime allocations / leaks)
 * - Coupled lifecycle with ShopTrafficController (cars, couples & kapcai motorcycles!)
 * - Street passersby, walk-in browsers, paired Flower Wall photo shoots, lounge sitters, emotes & rain umbrellas
 * - Exclusive slot reservation, soft personal-space steering, pickup_handover yield, and closed-shop respect
 */
export class CustomerCrowdController {
  private agents: ActiveCustomer[];
  private traffic: ShopTrafficController;
  private seats: LoungeSeatAnchor[];
  private callbacks: CrowdCallbacks;

  private reservedSlots = new Set<string>();
  private carPassengersRemaining = new Map<number, number>();
  private shopClosed = false;
  private isNight = false;
  private ecoMode = false;
  private raining = false;
  private emotesEnabled = true;
  private crowdMode: CrowdDensityMode = "normal";
  private pickupCounterBusy = false;

  private spawnTimer = 2.0;
  private carDispatchTimer = 5.5;
  private motoDispatchTimer = 8.5;
  private elapsed = 0;
  private rngState = 987654321;

  constructor(
    opts: {
      customers: PooledCustomer[];
      loungeSeats: LoungeSeatAnchor[];
      traffic: ShopTrafficController;
    },
    callbacks: CrowdCallbacks = {},
  ) {
    this.traffic = opts.traffic;
    this.seats = opts.loungeSeats;
    this.callbacks = callbacks;

    this.agents = opts.customers.map((pool, i) => {
      pool.group.visible = false;
      pool.bag.visible = false;
      if (pool.umbrella) pool.umbrella.visible = false;
      if (pool.emote) pool.emote.sprite.visible = false;
      return {
        pool,
        state: "offstage",
        transport: { kind: "foot", exitNode: "street_left" },
        partnerId: null,
        itinerary: [],
        currentStep: null,
        reservedSlotId: null,
        path: [],
        targetFace: null,
        animMode: "idle",
        activeSeatH: 0.43,
        standFromX: 0,
        standFromZ: 0,
        standToX: 0,
        standToZ: 0,
        timer: 0,
        hasBag: false,
        isInsideShop: false,
        holdingUmbrella: false,
        emoteTimer: 0,
        emoteMaxDur: 2.6,
        lastBoardedVehicle: null,
        baseSpeed: 1.08 + ((i * 37) % 10) * 0.036,
        phaseOffset: i * 1.17,
      };
    });

    this.seedInitialLivingScene();
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private pickFreeSpot(kinds: ActivitySpotKind[], excludeIds: Set<string>): ActivitySpot | null {
    const candidates = ACTIVITY_SPOTS.filter((s) => {
      if (!kinds.includes(s.kind)) return false;
      if (excludeIds.has(s.id) || this.reservedSlots.has(s.id)) return false;
      if (this.pickupCounterBusy && s.id === "spot_counter_1") return false;
      return true;
    });
    if (candidates.length === 0) return null;
    return candidates[Math.floor(this.rand() * candidates.length)];
  }

  private pickFreeSeat(excludeIds: Set<string>): LoungeSeatAnchor | null {
    const candidates = this.seats.filter((s) => !excludeIds.has(s.id) && !this.reservedSlots.has(s.id));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(this.rand() * candidates.length)];
  }

  private releaseSlot(agent: ActiveCustomer) {
    if (agent.reservedSlotId) {
      this.reservedSlots.delete(agent.reservedSlotId);
      agent.reservedSlotId = null;
    }
  }

  /** Lets Shah reserve a free lounge armchair/sofa seat during a cozy tea break so customers won't sit on him. */
  reserveStaffSeat(preferredIds: string[] = ["armchair_2", "armchair_1", "sofa_2", "sofa_1"]): LoungeSeatAnchor | null {
    for (const id of preferredIds) {
      const seat = this.seats.find((s) => s.id === id && !this.reservedSlots.has(s.id));
      if (seat) {
        this.reservedSlots.add(seat.id);
        return seat;
      }
    }
    const fallback = this.seats.find((s) => !this.reservedSlots.has(s.id));
    if (fallback) {
      this.reservedSlots.add(fallback.id);
      return fallback;
    }
    return null;
  }

  releaseStaffSeat(seatId: string | null) {
    if (seatId) this.reservedSlots.delete(seatId);
  }

  /** Populates an immediately lively shop on load (2 parked car owners + 1 parked moto owner + 1 walk-in + 1 passerby). */
  private seedInitialLivingScene() {
    // 1. Seated lounge customer who arrived in a parked car (Bay 7 — dead center in front of shop!)
    const sitter = this.agents.find((a) => a.state === "offstage" && a.pool.canSit);
    const sofaSeat = this.seats[0];
    if (sitter && sofaSeat) {
      const seeded = this.traffic.seedParkedCar(7, sitter.pool.id);
      if (seeded) {
        this.carPassengersRemaining.set(seeded.vehicleId, 1);
        this.reservedSlots.add(sofaSeat.id);
        sitter.reservedSlotId = sofaSeat.id;
        sitter.transport = { kind: "car", vehicleId: seeded.vehicleId, bay: seeded.bay, side: "driver" };
        sitter.state = "sitting";
        sitter.isInsideShop = true;
        sitter.hasBag = false;
        sitter.pool.bag.visible = false;
        sitter.pool.group.position.set(sofaSeat.x, 0, sofaSeat.z);
        sitter.pool.group.rotation.y = sofaSeat.face;
        sitter.pool.group.visible = true;
        sitter.targetFace = sofaSeat.face;
        sitter.activeSeatH = sofaSeat.seatH;
        sitter.animMode = "sit_phone";
        sitter.currentStep = { kind: "seat", seatId: sofaSeat.id, anim: "sit_phone", duration: 9.5 };
        sitter.timer = 9.5;
        sitter.itinerary = [{ kind: "spot", spotId: "spot_counter_2", anim: "idle", duration: 4.5, receiveBag: true, emote: "bag" }];
      }
    }

    // 2. Counter buyer who arrived in a parked car (Bay 8) — will receive gift bag & walk out to their car within ~7s!
    const buyer = this.agents.find((a) => a.state === "offstage");
    const counterSpot = ACTIVITY_SPOTS.find((s) => s.id === "spot_counter_1");
    if (buyer && counterSpot) {
      const seeded = this.traffic.seedParkedCar(8, buyer.pool.id);
      if (seeded) {
        this.carPassengersRemaining.set(seeded.vehicleId, 1);
        this.reservedSlots.add(counterSpot.id);
        buyer.reservedSlotId = counterSpot.id;
        buyer.transport = { kind: "car", vehicleId: seeded.vehicleId, bay: seeded.bay, side: "driver" };
        buyer.state = "at_step";
        buyer.isInsideShop = true;
        buyer.hasBag = false;
        buyer.pool.bag.visible = false;
        buyer.pool.group.position.set(counterSpot.x, 0, counterSpot.z);
        buyer.pool.group.rotation.y = counterSpot.face;
        buyer.pool.group.visible = true;
        buyer.targetFace = counterSpot.face;
        buyer.animMode = "idle";
        buyer.currentStep = { kind: "spot", spotId: counterSpot.id, anim: "idle", duration: 5.5, receiveBag: true, emote: "bag" };
        buyer.timer = 5.5;
        buyer.itinerary = [];
      }
    }

    // 3. Display browser who arrived on a parked kapcai motorcycle!
    const motoSeed = this.traffic.seedParkedMoto(0, -1);
    const motoShopper = motoSeed
      ? this.agents.find((a) => a.state === "offstage" && a.pool.presetIndex === motoSeed.presetIndex) ??
        this.agents.find((a) => a.state === "offstage")
      : null;
    const displaySpot = ACTIVITY_SPOTS.find((s) => s.id === "spot_plinth3");
    if (motoSeed && motoShopper && displaySpot) {
      this.traffic.setParkedMotoOwner(motoSeed.vehicleId, motoShopper.pool.id);
      this.reservedSlots.add(displaySpot.id);
      motoShopper.reservedSlotId = displaySpot.id;
      motoShopper.transport = { kind: "moto", vehicleId: motoSeed.vehicleId, bay: motoSeed.bay };
      motoShopper.state = "at_step";
      motoShopper.isInsideShop = true;
      motoShopper.pool.group.position.set(displaySpot.x, 0, displaySpot.z);
      motoShopper.pool.group.rotation.y = displaySpot.face;
      motoShopper.pool.group.visible = true;
      motoShopper.targetFace = displaySpot.face;
      motoShopper.animMode = "browse";
      motoShopper.currentStep = { kind: "spot", spotId: displaySpot.id, anim: "browse", duration: 5.0, emote: "heart" };
      motoShopper.timer = 5.0;
      motoShopper.itinerary = [{ kind: "spot", spotId: "spot_flower_wall", anim: "photo", duration: 5.5, emote: "camera" }];
    }

    // 4. One walk-in customer already entering through the front walkway!
    const walker = this.agents.find((a) => a.state === "offstage");
    if (walker) {
      this.startWalkInCustomer(walker, { x: -3.2, z: 1.65 }, "street_side_far");
    }

    // 5. One street passerby strolling along the five-foot way!
    const passerby = this.agents.find((a) => a.state === "offstage");
    if (passerby) {
      this.startPasserby(passerby, true);
    }
  }

  /** Builds a realistic multi-stop inside-shop itinerary (browser, photo-taker, buyer, or lounge waiter). */
  private buildShopItinerary(agent: ActiveCustomer): ItineraryStep[] {
    const steps: ItineraryStep[] = [];
    const used = new Set<string>();
    const roll = this.rand();

    // Stop 1: Always admire at least one bouquet display or Flower Wall
    const first = this.pickFreeSpot(["browse", "photo"], used);
    if (first) {
      used.add(first.id);
      const anim: CustomerAnimMode = first.kind === "photo" && this.rand() < 0.72 ? "photo" : "browse";
      steps.push({
        kind: "spot",
        spotId: first.id,
        anim,
        duration: first.minDur + this.rand() * (first.maxDur - first.minDur),
        emote: anim === "photo" ? "camera" : this.rand() < 0.55 ? "heart" : undefined,
      });
    }

    // Optional Stop 2: Either a second display OR relaxing in the waiting lounge (pants wearers only)
    if (roll < 0.28 && agent.pool.canSit) {
      const seat = this.pickFreeSeat(used);
      if (seat) {
        used.add(seat.id);
        steps.push({
          kind: "seat",
          seatId: seat.id,
          anim: this.rand() < 0.65 ? "sit_phone" : "sit",
          duration: 9.0 + this.rand() * 8.0,
        });
      }
    } else if (roll < 0.72) {
      const second = this.pickFreeSpot(["browse", "photo"], used);
      if (second) {
        used.add(second.id);
        const anim: CustomerAnimMode = second.kind === "photo" && this.rand() < 0.75 ? "photo" : "browse";
        steps.push({
          kind: "spot",
          spotId: second.id,
          anim,
          duration: second.minDur + this.rand() * (second.maxDur - second.minDur),
          emote: anim === "photo" ? "camera" : this.rand() < 0.5 ? "heart" : undefined,
        });
      }
    }

    // Optional Final Stop: Visit counter to order/collect gift bag (~58% of shop visitors!)
    if (this.rand() < 0.58) {
      const counter = this.pickFreeSpot(["counter"], used);
      if (counter) {
        used.add(counter.id);
        steps.push({
          kind: "spot",
          spotId: counter.id,
          anim: "idle",
          duration: counter.minDur + this.rand() * (counter.maxDur - counter.minDur),
          receiveBag: true,
          emote: "bag",
        });
      }
    }

    return steps;
  }

  /** Builds coordinated paired activities for couples / friends visiting together. */
  private buildPairItineraries(
    lead: ActiveCustomer,
    companion: ActiveCustomer,
  ): { leadSteps: ItineraryStep[]; compSteps: ItineraryStep[] } {
    const leadSteps: ItineraryStep[] = [];
    const compSteps: ItineraryStep[] = [];
    const used = new Set<string>();

    // Stop 1: Paired Flower Wall photo shoot (companion poses at wall, lead snaps photo!) or twin display browsing
    const canPhotoShoot =
      !this.reservedSlots.has("spot_flower_pose") &&
      !this.reservedSlots.has("spot_flower_cam") &&
      !this.reservedSlots.has("spot_flower_wall") &&
      this.rand() < 0.68;

    if (canPhotoShoot) {
      const dur = 6.2 + this.rand() * 2.2;
      leadSteps.push({ kind: "spot", spotId: "spot_flower_cam", anim: "photo", duration: dur, emote: "camera" });
      compSteps.push({ kind: "spot", spotId: "spot_flower_pose", anim: "pose", duration: dur, emote: "heart" });
      used.add("spot_flower_cam");
      used.add("spot_flower_pose");
    } else {
      const s1 = this.pickFreeSpot(["browse"], used);
      if (s1) {
        used.add(s1.id);
        leadSteps.push({ kind: "spot", spotId: s1.id, anim: "browse", duration: 5.5, emote: "heart" });
      }
      const s2 = this.pickFreeSpot(["browse"], used);
      if (s2) {
        used.add(s2.id);
        compSteps.push({ kind: "spot", spotId: s2.id, anim: "browse", duration: 5.5, emote: "chat" });
      }
    }

    // Stop 2: Sit side-by-side on the sofa chatting (if both wear pants & two sofa seats are free!)
    const sofa0 = this.seats.find((s) => s.id === "sofa_0" && !this.reservedSlots.has(s.id));
    const sofa1 = this.seats.find((s) => s.id === "sofa_1" && !this.reservedSlots.has(s.id));
    if (lead.pool.canSit && companion.pool.canSit && sofa0 && sofa1 && this.rand() < 0.55) {
      const sitDur = 8.5 + this.rand() * 5.0;
      leadSteps.push({ kind: "seat", seatId: sofa0.id, anim: "sit", duration: sitDur, emote: "chat" });
      compSteps.push({ kind: "seat", seatId: sofa1.id, anim: "sit", duration: sitDur, emote: "chat" });
    }

    // Stop 3: Visit counter together — lead receives the Ayasha Blooms gift bag while partner waits beside!
    const cLead = this.pickFreeSpot(["counter"], used);
    if (cLead) {
      used.add(cLead.id);
      const dur = 5.0 + this.rand() * 2.2;
      leadSteps.push({ kind: "spot", spotId: cLead.id, anim: "idle", duration: dur, receiveBag: true, emote: "bag" });
      const cPartner = this.pickFreeSpot(["counter"], used) ?? this.pickFreeSpot(["browse"], used);
      if (cPartner) {
        used.add(cPartner.id);
        compSteps.push({ kind: "spot", spotId: cPartner.id, anim: "idle", duration: dur, emote: "chat" });
      }
    }

    return { leadSteps, compSteps };
  }

  private resetAgentForTrip(agent: ActiveCustomer) {
    agent.hasBag = false;
    agent.pool.bag.visible = false;
    agent.isInsideShop = false;
    agent.holdingUmbrella = false;
    if (agent.pool.umbrella) agent.pool.umbrella.visible = false;
    if (agent.pool.emote) agent.pool.emote.sprite.visible = false;
    agent.emoteTimer = 0;
    agent.currentStep = null;
    agent.partnerId = null;
    agent.lastBoardedVehicle = null;
    this.releaseSlot(agent);
  }

  private triggerEmote(agent: ActiveCustomer, kind: CustomerEmoteKind, duration = 2.6) {
    if (!this.emotesEnabled || !agent.pool.emote) return;
    agent.pool.emote.setKind(kind);
    agent.pool.emote.sprite.visible = true;
    agent.emoteTimer = duration;
    agent.emoteMaxDur = duration;
  }

  /** Called by ShopTrafficController when a customer car or kapcai finishes parking! */
  handleVehicleParked(notice: VehicleArrivalNotice): number | null {
    if (this.shopClosed) return null;

    let agent: ActiveCustomer | undefined;
    if (notice.kind === "moto") {
      // Prefer the walking customer whose outfit matches the helmeted kapcai rider!
      agent =
        this.agents.find((a) => a.state === "offstage" && a.pool.presetIndex === notice.presetIndex) ??
        this.agents.find((a) => a.state === "offstage");
    } else {
      agent = this.agents.find((a) => a.state === "offstage");
    }
    if (!agent) return null;

    this.resetAgentForTrip(agent);

    if (notice.kind === "car") {
      // ~40% of arriving cars bring a paired couple (driver + passenger)!
      const companion =
        !this.ecoMode && this.rand() < 0.42
          ? this.agents.find((a) => a.state === "offstage" && a.pool.id !== agent.pool.id)
          : undefined;

      agent.transport = { kind: "car", vehicleId: notice.vehicleId, bay: notice.bay, side: "driver" };
      agent.pool.group.position.set(notice.bay.doorX, 0, notice.bay.doorZ);
      agent.pool.group.rotation.y = PI;
      agent.pool.group.visible = true;

      if (companion) {
        this.resetAgentForTrip(companion);
        agent.partnerId = companion.pool.id;
        companion.partnerId = agent.pool.id;
        this.carPassengersRemaining.set(notice.vehicleId, 2);

        companion.transport = { kind: "car", vehicleId: notice.vehicleId, bay: notice.bay, side: "passenger" };
        // Passenger exits opposite side of the parked car (car faces -Z so left/passenger door is bay.x - 1.18)
        companion.pool.group.position.set(notice.bay.x - 1.18, 0, notice.bay.doorZ + 0.15);
        companion.pool.group.rotation.y = PI;
        companion.pool.group.visible = true;

        const { leadSteps, compSteps } = this.buildPairItineraries(agent, companion);
        agent.itinerary = leadSteps;
        companion.itinerary = compSteps;
        this.advanceAgentToNextStep(agent, true);
        this.advanceAgentToNextStep(companion, true);
      } else {
        this.carPassengersRemaining.set(notice.vehicleId, 1);
        agent.itinerary = this.buildShopItinerary(agent);
        this.advanceAgentToNextStep(agent, true);
      }
      return agent.pool.id;
    }

    agent.transport = { kind: "moto", vehicleId: notice.vehicleId, bay: notice.bay };
    agent.pool.group.position.set(notice.bay.dismountX, 0, notice.bay.dismountZ);
    agent.pool.group.rotation.y = PI;
    agent.pool.group.visible = true;
    agent.itinerary = this.buildShopItinerary(agent);
    this.advanceAgentToNextStep(agent, true);
    return agent.pool.id;
  }

  private startWalkInCustomer(agent: ActiveCustomer, startPos: { x: number; z: number }, exitNode: PublicNodeId) {
    this.resetAgentForTrip(agent);
    agent.transport = { kind: "foot", exitNode };
    agent.pool.group.position.set(startPos.x, 0, startPos.z);
    agent.pool.group.rotation.y = startPos.x < 0 ? PI / 2 : -PI / 2;
    agent.pool.group.visible = true;
    agent.itinerary = this.buildShopItinerary(agent);
    this.advanceAgentToNextStep(agent, false);
  }

  private startWalkInPair(
    lead: ActiveCustomer,
    companion: ActiveCustomer,
    startPos: { x: number; z: number },
    exitNode: PublicNodeId,
  ) {
    this.resetAgentForTrip(lead);
    this.resetAgentForTrip(companion);
    lead.partnerId = companion.pool.id;
    companion.partnerId = lead.pool.id;

    lead.transport = { kind: "foot", exitNode };
    companion.transport = { kind: "foot", exitNode };
    lead.pool.group.position.set(startPos.x, 0, startPos.z);
    companion.pool.group.position.set(startPos.x + (startPos.x < 0 ? -0.65 : 0.65), 0, startPos.z + 0.35);
    const yaw = startPos.x < 0 ? PI / 2 : -PI / 2;
    lead.pool.group.rotation.y = yaw;
    companion.pool.group.rotation.y = yaw;
    lead.pool.group.visible = true;
    companion.pool.group.visible = true;

    const { leadSteps, compSteps } = this.buildPairItineraries(lead, companion);
    lead.itinerary = leadSteps;
    companion.itinerary = compSteps;
    this.advanceAgentToNextStep(lead, false);
    this.advanceAgentToNextStep(companion, false);
  }

  private startPasserby(agent: ActiveCustomer, fromLeft: boolean) {
    this.resetAgentForTrip(agent);

    const startNode: PublicNodeId = fromLeft ? "street_left" : "street_side_far";
    const exitNode: PublicNodeId = fromLeft ? "street_side_far" : "street_left";
    const startPt = PUBLIC_NODES[startNode];
    agent.transport = { kind: "foot", exitNode };
    agent.pool.group.position.set(startPt.x, 0, startPt.z);
    agent.pool.group.rotation.y = fromLeft ? PI / 2 : 0;
    agent.pool.group.visible = true;

    // 55% chance to pause briefly at an exterior window / A-frame sign while strolling past (less likely in rain)
    const used = new Set<string>();
    const glance = this.rand() < (this.raining ? 0.25 : 0.55) ? this.pickFreeSpot(["window"], used) : null;
    agent.itinerary = glance
      ? [
          {
            kind: "spot",
            spotId: glance.id,
            anim: "browse",
            duration: glance.minDur + this.rand() * (glance.maxDur - glance.minDur),
            emote: "heart",
          },
        ]
      : [];

    if (agent.itinerary.length > 0) {
      this.advanceAgentToNextStep(agent, false);
    } else {
      this.sendAgentToExit(agent);
    }
  }

  private advanceAgentToNextStep(agent: ActiveCustomer, fromVehicleBay: boolean) {
    this.releaseSlot(agent);
    const gx = agent.pool.group.position.x;
    const gz = agent.pool.group.position.z;

    // Try steps from itinerary until we reserve one (skipping any spot taken while agent was busy)
    while (agent.itinerary.length > 0) {
      const next = agent.itinerary.shift()!;
      if (next.kind === "spot") {
        const spot = ACTIVITY_SPOTS.find((s) => s.id === next.spotId);
        if (!spot || this.reservedSlots.has(spot.id) || (this.pickupCounterBusy && spot.id === "spot_counter_1")) {
          continue;
        }
        this.reservedSlots.add(spot.id);
        agent.reservedSlotId = spot.id;
        agent.currentStep = next;

        const path: PublicWaypoint[] = [];
        if (fromVehicleBay && agent.transport.kind === "car") {
          const walkX = agent.transport.side === "passenger" ? agent.transport.bay.x - 1.18 : agent.transport.bay.walkwayX;
          path.push({ x: walkX, z: agent.transport.bay.walkwayZ });
        } else if (fromVehicleBay && agent.transport.kind === "moto") {
          path.push({ x: agent.transport.bay.walkwayX, z: agent.transport.bay.walkwayZ });
        }
        const fromPt = path.length > 0 ? path[path.length - 1] : { x: gx, z: gz };
        path.push(...findPublicPath(fromPt.x, fromPt.z, spot.gateway));
        path.push({ x: spot.x, z: spot.z, face: spot.face });

        agent.path = path;
        agent.targetFace = spot.face;
        agent.state = "walking_to_step";
        return;
      }

      if (next.kind === "seat") {
        const seat = this.seats.find((s) => s.id === next.seatId);
        if (!seat || this.reservedSlots.has(seat.id)) continue;
        this.reservedSlots.add(seat.id);
        agent.reservedSlotId = seat.id;
        agent.currentStep = next;

        const path = findPublicPath(gx, gz, seat.gatewayNode);
        path.push({ x: seat.approachX, z: seat.approachZ });
        path.push({ x: seat.x, z: seat.z, face: seat.face });
        agent.path = path;
        agent.targetFace = seat.face;
        agent.activeSeatH = seat.seatH;
        agent.state = "walking_to_step";
        return;
      }
    }

    // Itinerary finished -> exit shop & return to parked car/moto or walk away down street!
    this.sendAgentToExit(agent);
  }

  private sendAgentToExit(agent: ActiveCustomer) {
    this.releaseSlot(agent);
    agent.currentStep = null;
    const gx = agent.pool.group.position.x;
    const gz = agent.pool.group.position.z;

    if (agent.transport.kind === "car") {
      const bay = agent.transport.bay;
      const isPassenger = agent.transport.side === "passenger";
      const targetDoorX = isPassenger ? bay.x - 1.18 : bay.doorX;
      const targetFace = isPassenger ? PI / 2 : -PI / 2;
      const gateway: PublicNodeId = bay.x < 0 ? "paving_mid_l" : "paving_mid_r";
      const path = findPublicPath(gx, gz, gateway);
      path.push({ x: targetDoorX, z: bay.walkwayZ });
      path.push({ x: targetDoorX, z: bay.doorZ, face: targetFace });
      agent.path = path;
      agent.targetFace = targetFace;
      agent.state = "exiting";
      return;
    }

    if (agent.transport.kind === "moto") {
      const bay = agent.transport.bay;
      const path = findPublicPath(gx, gz, "paving_r");
      path.push({ x: bay.walkwayX, z: bay.walkwayZ });
      path.push({ x: bay.dismountX, z: bay.dismountZ, face: PI / 2 });
      agent.path = path;
      agent.targetFace = PI / 2;
      agent.state = "exiting";
      return;
    }

    agent.path = findPublicPath(gx, gz, agent.transport.exitNode);
    agent.targetFace = null;
    agent.state = "exiting";
  }

  private isStepInsideShop(step: ItineraryStep | null): boolean {
    if (!step) return false;
    if (step.kind === "seat") return true;
    const spot = ACTIVITY_SPOTS.find((s) => s.id === step.spotId);
    return spot ? spot.kind !== "window" : false;
  }

  private isInsideShopBounds(x: number, z: number): boolean {
    return z < 0.1 && Math.abs(x) < 6.0;
  }

  private isExposedToRain(x: number, z: number): boolean {
    if (!this.raining) return false;
    // Sheltered indoors and under the connected covered five-foot way along Ayasha Blooms & left neighbor shoplots
    if (x >= -34 && x <= 6.3 && z <= 2.45) return false;
    return true;
  }

  setShopClosed(closed: boolean) {
    this.shopClosed = closed;
    this.traffic.setShopClosed(closed);
    if (closed) {
      // Politely wrap up any shoppers currently inside or heading indoors so they exit to their cars/motos/street
      for (const a of this.agents) {
        if (a.state === "offstage" || a.state === "exiting" || a.state === "boarding") continue;
        if (a.isInsideShop || a.transport.kind !== "foot" || this.isStepInsideShop(a.currentStep)) {
          a.itinerary = [];
          if (a.state === "sitting") {
            a.timer = Math.min(a.timer, 0.8);
          } else if (a.state === "at_step") {
            a.timer = Math.min(a.timer, 0.8);
          } else if (a.state === "walking_to_step") {
            this.sendAgentToExit(a);
          }
        }
      }
    }
  }

  setNightMode(isNight: boolean) {
    this.isNight = isNight;
    this.traffic.setNightMode(isNight);
  }

  setEcoMode(eco: boolean) {
    this.ecoMode = eco;
    this.traffic.setEcoMode(eco);
  }

  setRaining(raining: boolean) {
    this.raining = raining;
    this.traffic.setRaining(raining);
    if (!raining) {
      for (const a of this.agents) {
        a.holdingUmbrella = false;
        if (a.pool.umbrella) a.pool.umbrella.visible = false;
      }
    }
  }

  setEmotesEnabled(enabled: boolean) {
    this.emotesEnabled = enabled;
    if (!enabled) {
      for (const a of this.agents) {
        a.emoteTimer = 0;
        if (a.pool.emote) a.pool.emote.sprite.visible = false;
      }
    }
  }

  setCrowdMode(mode: CrowdDensityMode) {
    this.crowdMode = mode;
    this.traffic.setCrowdMode(mode);
    // Nudge spawn timers immediately when switching to Busy so the rush kicks in briskly
    if (mode === "busy") {
      this.carDispatchTimer = Math.min(this.carDispatchTimer, 1.5);
      this.motoDispatchTimer = Math.min(this.motoDispatchTimer, 2.5);
      this.spawnTimer = Math.min(this.spawnTimer, 1.2);
    }
  }

  /** Reserves primary counter spot for real Supabase pickup_handover events; politely moves ambient shopper aside. */
  setPickupCounterBusy(busy: boolean) {
    this.pickupCounterBusy = busy;
    if (!busy) return;
    for (const a of this.agents) {
      if (a.reservedSlotId === "spot_counter_1") {
        if (a.state === "at_step") {
          a.hasBag = true;
          a.pool.bag.visible = true;
          this.triggerEmote(a, "bag", 2.4);
          a.timer = 0.2;
        } else if (a.state === "walking_to_step") {
          this.advanceAgentToNextStep(a, false);
        }
      }
    }
  }

  getActiveCounts(): { inside: number; outside: number; reserved: number; pairs: number } {
    let inside = 0;
    let outside = 0;
    let pairedAgents = 0;
    for (const a of this.agents) {
      if (a.state === "offstage") continue;
      if (this.isInsideShopBounds(a.pool.group.position.x, a.pool.group.position.z)) inside += 1;
      else outside += 1;
      if (a.partnerId !== null) pairedAgents += 1;
    }
    return { inside, outside, reserved: this.reservedSlots.size, pairs: Math.floor(pairedAgents / 2) };
  }

  /** Minimum horizontal distance from any visible active customer to the front glass doorway (0, 0.2). */
  getClosestDoorDistance(): number {
    let best = Infinity;
    for (const a of this.agents) {
      if (a.state === "offstage" || !a.pool.group.visible) continue;
      const d = Math.hypot(a.pool.group.position.x - 0, a.pool.group.position.z - 0.2);
      if (d < best) best = d;
    }
    return best;
  }

  /** Returns live tracking data for Entity Follow Cam (including boarded vehicle for automatic handoff). */
  getCustomerFollowInfo(customerId: number): CustomerFollowInfo | null {
    const a = this.agents.find((x) => x.pool.id === customerId);
    if (!a) return null;
    const g = a.pool.group;
    return {
      visible: a.state !== "offstage" && g.visible,
      x: g.position.x,
      y: a.state === "sitting" ? 1.0 : 1.32,
      z: g.position.z,
      yaw: g.rotation.y,
      label: a.pool.label ?? `Customer #${a.pool.id + 1}`,
      boardedVehicle: a.lastBoardedVehicle,
    };
  }

  /** Returns active customer world positions for soft personal-space steering. */
  private computeAvoidanceOffset(self: ActiveCustomer, moveDx: number, moveDz: number): { ox: number; oz: number } {
    const sx = self.pool.group.position.x;
    const sz = self.pool.group.position.z;
    let ox = 0;
    let oz = 0;
    const len = Math.hypot(moveDx, moveDz) || 1;
    const rx = moveDz / len; // right perpendicular vector
    const rz = -moveDx / len;

    for (const other of this.agents) {
      if (other.pool.id === self.pool.id || other.state === "offstage" || other.state === "sitting") continue;
      const dx = other.pool.group.position.x - sx;
      const dz = other.pool.group.position.z - sz;
      const d = Math.hypot(dx, dz);
      // Partners comfortably walk slightly closer together than strangers
      const radius = other.pool.id === self.partnerId ? 0.56 : 0.82;
      if (d > 0.01 && d < radius) {
        const ahead = (dx * moveDx + dz * moveDz) / (d * len);
        if (ahead > -0.15) {
          const push = ((radius - d) / radius) * 0.42;
          // Gently steer to the right (natural shoulder-pass)
          ox += rx * push;
          oz += rz * push;
        }
      }
    }
    return { ox, oz };
  }

  private updateEmote(agent: ActiveCustomer, dt: number) {
    const emote = agent.pool.emote;
    if (!emote) return;
    if (!this.emotesEnabled || agent.emoteTimer <= 0 || agent.state === "offstage") {
      emote.sprite.visible = false;
      agent.emoteTimer = 0;
      return;
    }
    agent.emoteTimer -= dt;
    if (agent.emoteTimer <= 0) {
      emote.sprite.visible = false;
      return;
    }
    const age = agent.emoteMaxDur - agent.emoteTimer;
    const p = age / agent.emoteMaxDur;
    const pop = p < 0.14 ? p / 0.14 : p > 0.78 ? (1 - p) / 0.22 : 1;
    const baseY = agent.state === "sitting" ? 1.56 : 1.98;
    emote.sprite.position.y = baseY + Math.sin(this.elapsed * 4.5 + agent.phaseOffset) * 0.045 + p * 0.08;
    const s = 0.34 * Math.max(0.01, pop);
    emote.sprite.scale.set(s, s, 1);
    emote.sprite.visible = true;
  }

  private updateUmbrella(agent: ActiveCustomer, dt: number) {
    const g = agent.pool.group;
    const wantUmbrella =
      agent.state !== "offstage" &&
      agent.state !== "sitting" &&
      agent.state !== "boarding" &&
      this.isExposedToRain(g.position.x, g.position.z);

    agent.holdingUmbrella = wantUmbrella;
    const umb = agent.pool.umbrella;
    if (!umb) return;

    if (wantUmbrella) {
      umb.visible = true;
      const cur = umb.scale.x;
      const next = cur + (1 - cur) * Math.min(1, dt * 10);
      umb.scale.setScalar(next);
    } else if (umb.visible) {
      const next = umb.scale.x + (0.05 - umb.scale.x) * Math.min(1, dt * 12);
      umb.scale.setScalar(next);
      if (next <= 0.12) {
        umb.visible = false;
        umb.scale.setScalar(0.1);
      }
    }
  }

  private updateAgent(agent: ActiveCustomer, dt: number) {
    const g = agent.pool.group;
    const prevZ = g.position.z;

    switch (agent.state) {
      case "offstage":
        return;

      case "walking_to_step":
      case "exiting": {
        if (agent.path.length > 0) {
          const target = agent.path[0];
          const dx = target.x - g.position.x;
          const dz = target.z - g.position.z;
          const dist = Math.hypot(dx, dz);
          const rainHurry = agent.holdingUmbrella ? 1.18 : 1;
          const step = agent.baseSpeed * rainHurry * dt;

          if (dist <= step + 0.04) {
            g.position.x = target.x;
            g.position.z = target.z;
            agent.path.shift();
          } else {
            const { ox, oz } = this.computeAvoidanceOffset(agent, dx, dz);
            const steerDx = dx / dist + ox;
            const steerDz = dz / dist + oz;
            const sLen = Math.hypot(steerDx, steerDz) || 1;
            g.position.x += (steerDx / sLen) * step;
            g.position.z += (steerDz / sLen) * step;
            const desiredYaw = Math.atan2(steerDx, steerDz);
            g.rotation.y += normalizeAngle(desiredYaw - g.rotation.y) * Math.min(1, dt * 8.5);
          }

          // Detect crossing the front glass doorway threshold into the shop (exclude exterior side street x > 6)
          if (prevZ >= 0.0 && g.position.z < 0.0 && Math.abs(g.position.x) < 1.8 && !agent.isInsideShop) {
            agent.isInsideShop = true;
            this.callbacks.onCustomerEnteredDoor?.();
          } else if (!this.isInsideShopBounds(g.position.x, g.position.z)) {
            agent.isInsideShop = false;
          }

          agent.animMode = "walk";
        } else if (agent.state === "walking_to_step" && agent.currentStep) {
          if (agent.currentStep.kind === "seat") {
            agent.state = "sitting";
            agent.animMode = agent.currentStep.anim;
            agent.timer = agent.currentStep.duration;
            if (agent.currentStep.emote) this.triggerEmote(agent, agent.currentStep.emote, 3.0);
          } else {
            agent.state = "at_step";
            agent.animMode = agent.currentStep.anim;
            agent.timer = agent.currentStep.duration;
            if (agent.currentStep.emote && !agent.currentStep.receiveBag) {
              this.triggerEmote(agent, agent.currentStep.emote, 2.8);
            }
          }
        } else if (agent.state === "exiting") {
          if (agent.transport.kind === "car" || agent.transport.kind === "moto") {
            agent.state = "boarding";
            agent.animMode = "idle";
            agent.timer = 0.65;
          } else {
            // Foot customer reached off-stage street edge
            g.visible = false;
            agent.pool.bag.visible = false;
            if (agent.pool.umbrella) agent.pool.umbrella.visible = false;
            if (agent.pool.emote) agent.pool.emote.sprite.visible = false;
            agent.hasBag = false;
            agent.holdingUmbrella = false;
            agent.partnerId = null;
            agent.state = "offstage";
            return;
          }
        }
        break;
      }

      case "at_step": {
        if (agent.targetFace !== null) {
          g.rotation.y += normalizeAngle(agent.targetFace - g.rotation.y) * Math.min(1, dt * 7);
        }
        agent.timer -= dt;
        if (agent.timer <= 0) {
          if (agent.currentStep?.kind === "spot" && agent.currentStep.receiveBag) {
            agent.hasBag = true;
            agent.pool.bag.visible = true;
            this.triggerEmote(agent, "bag", 2.8);
            this.callbacks.onCustomerLeftCounter?.();
          }
          this.advanceAgentToNextStep(agent, false);
        }
        break;
      }

      case "sitting": {
        if (agent.targetFace !== null) {
          g.rotation.y += normalizeAngle(agent.targetFace - g.rotation.y) * Math.min(1, dt * 7);
        }
        agent.timer -= dt;
        if (agent.timer <= 0) {
          // Smoothly stand up and step forward to seat approach over 0.55s (no 1-frame teleport)
          const step = agent.currentStep;
          const seat = step?.kind === "seat" ? this.seats.find((s) => s.id === step.seatId) : null;
          agent.state = "standing_up";
          agent.animMode = "idle";
          agent.timer = 0.55;
          agent.standFromX = g.position.x;
          agent.standFromZ = g.position.z;
          agent.standToX = seat ? seat.approachX : g.position.x;
          agent.standToZ = seat ? seat.approachZ : g.position.z;
        }
        break;
      }

      case "standing_up": {
        agent.timer -= dt;
        const t = Math.max(0, Math.min(1, 1 - agent.timer / 0.55));
        const ease = t * t * (3 - 2 * t);
        g.position.x = agent.standFromX + (agent.standToX - agent.standFromX) * ease;
        g.position.z = agent.standFromZ + (agent.standToZ - agent.standFromZ) * ease;
        if (agent.timer <= 0) {
          g.position.x = agent.standToX;
          g.position.z = agent.standToZ;
          this.advanceAgentToNextStep(agent, false);
        }
        break;
      }

      case "boarding": {
        if (agent.targetFace !== null) {
          g.rotation.y += normalizeAngle(agent.targetFace - g.rotation.y) * Math.min(1, dt * 8);
        }
        agent.timer -= dt;
        if (agent.timer <= 0) {
          const tr = agent.transport;
          g.visible = false;
          agent.pool.bag.visible = false;
          if (agent.pool.umbrella) agent.pool.umbrella.visible = false;
          if (agent.pool.emote) agent.pool.emote.sprite.visible = false;
          agent.hasBag = false;
          agent.holdingUmbrella = false;
          agent.partnerId = null;
          agent.state = "offstage";
          if (tr.kind === "car") {
            agent.lastBoardedVehicle = { kind: "car", vehicleId: tr.vehicleId };
            const left = (this.carPassengersRemaining.get(tr.vehicleId) ?? 1) - 1;
            if (left <= 0) {
              this.carPassengersRemaining.delete(tr.vehicleId);
              this.traffic.notifyCarOwnerBoarded(tr.vehicleId);
            } else {
              this.carPassengersRemaining.set(tr.vehicleId, left);
            }
          } else if (tr.kind === "moto") {
            agent.lastBoardedVehicle = { kind: "moto", vehicleId: tr.vehicleId };
            this.traffic.notifyMotoOwnerBoarded(tr.vehicleId);
          }
          return;
        }
        break;
      }
    }

    // Match local ground elevation smoothly so feet stay planted on 0.08m sidewalks, 0.02m veranda, 0.01m marble & 0m road
    const targetGroundY = groundYAt(g.position.x, g.position.z);
    g.position.y += (targetGroundY - g.position.y) * Math.min(1, dt * 14);

    this.updateUmbrella(agent, dt);
    this.updateEmote(agent, dt);

    people.animatePerson(g, agent.animMode, this.elapsed, dt, {
      carrying: agent.hasBag ? "bag" : "none",
      umbrella: agent.holdingUmbrella,
      phaseOffset: agent.phaseOffset,
      seatH: agent.activeSeatH,
      speedScale: (agent.baseSpeed * (agent.holdingUmbrella ? 1.18 : 1)) / 1.32,
    });
  }

  private manageSpawning(dt: number) {
    const counts = this.getActiveCounts();
    const crowdInsideCap = this.crowdMode === "quiet" ? 3 : this.crowdMode === "busy" ? 8 : 5;
    const crowdTotalCap = this.crowdMode === "quiet" ? 4 : this.crowdMode === "busy" ? 9 : 8;
    const maxInside = this.shopClosed ? 0 : this.ecoMode ? Math.min(3, crowdInsideCap) : this.isNight ? Math.min(4, crowdInsideCap) : crowdInsideCap;
    const maxTotalActive = this.ecoMode ? Math.min(5, crowdTotalCap) : this.isNight ? Math.min(6, crowdTotalCap) : crowdTotalCap;
    const totalActive = counts.inside + counts.outside;

    const paceMul = this.crowdMode === "busy" ? 0.48 : this.crowdMode === "quiet" ? 1.85 : 1.0;

    // 1. Dispatch customer cars into open parking bays
    this.carDispatchTimer -= dt;
    if (this.carDispatchTimer <= 0) {
      const baseCarCd = this.isNight ? 18 + this.rand() * 10 : 10 + this.rand() * 8;
      this.carDispatchTimer = baseCarCd * paceMul;
      const targetCars = this.shopClosed
        ? 0
        : this.ecoMode
          ? 2
          : this.crowdMode === "quiet"
            ? 1
            : this.crowdMode === "busy"
              ? 4
              : this.isNight
                ? 2
                : 3;
      if (
        !this.shopClosed &&
        counts.inside < maxInside &&
        totalActive < maxTotalActive &&
        this.traffic.getActiveParkedCarCount() < targetCars
      ) {
        this.traffic.dispatchCarArrival();
      }
    }

    // 2. Dispatch customer kapcai motorcycles onto front-right apron
    this.motoDispatchTimer -= dt;
    if (this.motoDispatchTimer <= 0) {
      const baseMotoCd = this.isNight ? 20 + this.rand() * 10 : 12 + this.rand() * 9;
      this.motoDispatchTimer = baseMotoCd * paceMul;
      const targetMotos = this.shopClosed
        ? 0
        : this.ecoMode
          ? 1
          : this.crowdMode === "quiet"
            ? 1
            : this.crowdMode === "busy"
              ? 3
              : 2;
      if (
        !this.shopClosed &&
        counts.inside < maxInside &&
        totalActive < maxTotalActive &&
        this.traffic.getActiveParkedMotoCount() < targetMotos
      ) {
        this.traffic.dispatchMotoArrival();
      }
    }

    // 3. Dispatch foot walk-in shoppers (solo or couples!) & street passersby
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const baseFootCd = this.isNight ? 9 + this.rand() * 6 : 5.5 + this.rand() * 5;
      this.spawnTimer = baseFootCd * paceMul;
      if (totalActive >= maxTotalActive) return;
      const freeAgents = this.agents.filter((a) => a.state === "offstage");
      if (freeAgents.length === 0) return;

      const fromLeft = this.rand() < 0.55;
      const wantShop = !this.shopClosed && counts.inside < maxInside && this.rand() < (this.crowdMode === "busy" ? 0.72 : 0.58);
      if (wantShop) {
        const startPt = fromLeft ? PUBLIC_NODES.street_left : PUBLIC_NODES.street_side_far;
        const exitNode: PublicNodeId = this.rand() < 0.5 ? "street_left" : "street_side_far";
        const makePair =
          !this.ecoMode &&
          freeAgents.length >= 2 &&
          counts.inside + 2 <= maxInside &&
          totalActive + 2 <= maxTotalActive &&
          this.rand() < 0.34;
        if (makePair) {
          this.startWalkInPair(freeAgents[0], freeAgents[1], startPt, exitNode);
        } else {
          this.startWalkInCustomer(freeAgents[0], startPt, exitNode);
        }
      } else {
        this.startPasserby(freeAgents[0], fromLeft);
      }
    }
  }

  update(dt: number) {
    this.elapsed += dt;
    this.manageSpawning(dt);
    for (const agent of this.agents) {
      this.updateAgent(agent, dt);
    }
  }
}
