import type * as THREE_NS from "three";
import type { ShopBouquetVariant, ShopStationId, ShopTimelineEvent } from "@/lib/shop3d";
import { people, PLUM, GOLD } from "./lib/index.js";
import { CustomerCrowdController } from "./customers";
import { shopSound } from "./sound";
import { ShopTrafficController, type CrowdDensityMode } from "./traffic";
import type { BuiltShopWorld, FollowableEntity } from "./world";

const PI = Math.PI;

type NodeId =
  | "assembly_back"
  | "board_spot"
  | "wrapping_back"
  | "back_aisle_l"
  | "back_aisle_mid"
  | "back_aisle_r"
  | "stock_spot"
  | "ready_spot"
  | "counter_back"
  | "rider_inside"
  | "lounge_pass"
  | "counter_front"
  | "center_hall"
  | "display_spot"
  | "entrance_in"
  | "entrance_out";

type Waypoint = { x: number; z: number; face?: number };

const NODES: Record<NodeId, Waypoint> = {
  assembly_back: { x: -1.35, z: -14.42, face: 0 },
  board_spot: { x: 0.35, z: -14.7, face: PI },
  wrapping_back: { x: 1.95, z: -14.42, face: 0 },
  back_aisle_l: { x: -3.2, z: -11.75 },
  back_aisle_mid: { x: 0.35, z: -11.75 },
  back_aisle_r: { x: 4.55, z: -11.75 },
  stock_spot: { x: -4.55, z: -9.4, face: -PI / 2 },
  ready_spot: { x: 4.78, z: -9.05, face: PI / 2 },
  counter_back: { x: 2.6, z: -9.15, face: 0 },
  rider_inside: { x: 5.32, z: -11.8, face: PI / 2 },
  lounge_pass: { x: 4.45, z: -6.9 },
  counter_front: { x: 2.35, z: -7.15, face: PI },
  center_hall: { x: 0.9, z: -6.1 },
  display_spot: { x: -0.75, z: -3.3, face: -PI / 2 },
  entrance_in: { x: 0.45, z: -1.5 },
  entrance_out: { x: 0.35, z: 4.4 },
};

const EDGES: [NodeId, NodeId][] = [
  ["assembly_back", "board_spot"],
  ["board_spot", "wrapping_back"],
  ["board_spot", "back_aisle_mid"],
  ["back_aisle_mid", "back_aisle_l"],
  ["back_aisle_mid", "back_aisle_r"],
  ["back_aisle_l", "stock_spot"],
  ["back_aisle_r", "ready_spot"],
  ["back_aisle_r", "rider_inside"],
  ["ready_spot", "counter_back"],
  ["ready_spot", "lounge_pass"],
  ["lounge_pass", "counter_front"],
  ["counter_front", "center_hall"],
  ["center_hall", "display_spot"],
  ["display_spot", "entrance_in"],
  ["center_hall", "entrance_in"],
  ["entrance_in", "entrance_out"],
];

const ADJ: Record<NodeId, NodeId[]> = Object.fromEntries(
  (Object.keys(NODES) as NodeId[]).map((k) => [k, [] as NodeId[]]),
) as Record<NodeId, NodeId[]>;
for (const [a, b] of EDGES) {
  ADJ[a].push(b);
  ADJ[b].push(a);
}

function nearestNode(x: number, z: number): NodeId {
  let best: NodeId = "back_aisle_mid";
  let bestD = Infinity;
  for (const id of Object.keys(NODES) as NodeId[]) {
    const n = NODES[id];
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

function findPath(fromX: number, fromZ: number, target: NodeId): Waypoint[] {
  const start = nearestNode(fromX, fromZ);
  if (start === target) return [NODES[target]];
  const queue: NodeId[] = [start];
  const prev = new Map<NodeId, NodeId | null>([[start, null]]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === target) break;
    for (const next of ADJ[cur]) {
      if (!prev.has(next)) {
        prev.set(next, cur);
        queue.push(next);
      }
    }
  }
  if (!prev.has(target)) return [NODES[target]];
  const path: NodeId[] = [];
  let p: NodeId | null = target;
  while (p) {
    path.unshift(p);
    p = prev.get(p) ?? null;
  }
  return path.slice(1).map((id) => NODES[id]);
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > PI) out -= PI * 2;
  while (out < -PI) out += PI * 2;
  return out;
}

type ActorAnimMode = "idle" | "walk" | "work" | "wrap" | "counter" | "handover" | "wave" | "celebrate" | "carry";

type ActorState = {
  group: THREE_NS.Group;
  path: Waypoint[];
  targetFace: number | null;
  mode: ActorAnimMode;
  carrying: "none" | "box" | "bouquet";
  phaseOffset: number;
  baseSpeed: number;
  statusSub: string | null;
};

type StoryStep = {
  duration: number;
  onStart?: () => void;
  sparkleAt?: [number, number, number] | null;
};

export type DirectorSnapshot = {
  activeEvent: ShopTimelineEvent | null;
  queueLength: number;
  replayActive: boolean;
  replayIndex: number;
  replayTotal: number;
  replayProgress: number;
  activeActorPos: [number, number, number] | null;
  activeStation: ShopStationId | null;
  crowdStats: {
    inside: number;
    parkedCars: number;
    parkedMotos: number;
  };
};

export type ResolvedFollowTarget = {
  entity: FollowableEntity;
  pos: [number, number, number];
  yaw: number;
  label: string;
  distance: number;
  height: number;
};

export class ShopDirector {
  private world: BuiltShopWorld;
  private shah: ActorState;
  private aisyah: ActorState;
  private guest: ActorState;
  private rider: ActorState;
  private traffic: ShopTrafficController;
  private crowd: CustomerCrowdController;

  private scooterState: "hidden" | "arriving" | "parked" | "leaving" = "hidden";
  private scooterZ = -30;

  private eventQueue: ShopTimelineEvent[] = [];
  private activeEvent: ShopTimelineEvent | null = null;
  private steps: StoryStep[] = [];
  private stepIdx = 0;
  private stepTimer = 0;
  private sparklePos: [number, number, number] | null = null;

  private replayMode = false;
  private replayTotal = 0;
  private replayCompleted = 0;

  private hasOverdue = false;
  private shopClosed = false;
  private doorOpen = 0;
  private ambientTimer = 4.5;
  private ambientCursor = 0;
  private aisyahWaveTimer = 0;
  private elapsed = 0;
  private onChange?: (snap: DirectorSnapshot) => void;
  private lastSnapKey = "";

  constructor(world: BuiltShopWorld, onChange?: (snap: DirectorSnapshot) => void) {
    this.world = world;
    this.onChange = onChange;

    this.shah = {
      group: world.shah,
      path: [],
      targetFace: 0,
      mode: "work",
      carrying: "none",
      phaseOffset: 0,
      baseSpeed: 1.55,
      statusSub: "Assembly",
    };
    this.aisyah = {
      group: world.aisyah,
      path: [],
      targetFace: 0,
      mode: "wrap",
      carrying: "none",
      phaseOffset: 2.1,
      baseSpeed: 1.48,
      statusSub: "Wrapping",
    };
    this.guest = {
      group: world.pickupCustomer,
      path: [],
      targetFace: PI,
      mode: "idle",
      carrying: "none",
      phaseOffset: 1.1,
      baseSpeed: 1.4,
      statusSub: null,
    };
    this.rider = {
      group: world.riderPerson,
      path: [],
      targetFace: -PI / 2,
      mode: "idle",
      carrying: "none",
      phaseOffset: 3.4,
      baseSpeed: 1.5,
      statusSub: null,
    };

    people.setTagSub(this.shah.group.userData.tag, "At Assembly");
    people.setTagSub(this.aisyah.group.userData.tag, "At Wrapping");

    this.traffic = new ShopTrafficController(
      {
        carBays: world.carBays,
        motoBays: world.motoBays,
        customerCars: world.customerCars,
        customerMotos: world.customerMotos,
        roadVehicles: world.roadVehicles,
      },
      {
        onVehicleParked: (notice) => this.crowd?.handleVehicleParked(notice) ?? null,
      },
    );
    this.crowd = new CustomerCrowdController(
      {
        customers: world.pooledCustomers,
        loungeSeats: world.loungeSeats,
        traffic: this.traffic,
      },
      {
        onCustomerLeftCounter: () => {
          if (!this.activeEvent && this.aisyah.path.length === 0 && this.aisyah.mode === "counter") {
            this.aisyah.mode = "wave";
            this.aisyahWaveTimer = 1.8;
          }
        },
      },
    );
  }

  setHasOverdue(overdue: boolean) {
    this.hasOverdue = overdue;
  }

  setShopClosed(closed: boolean) {
    this.shopClosed = closed;
    this.crowd.setShopClosed(closed);
  }

  setNightMode(isNight: boolean) {
    this.crowd.setNightMode(isNight);
  }

  setEcoMode(eco: boolean) {
    this.crowd.setEcoMode(eco);
  }

  setRaining(raining: boolean) {
    this.crowd.setRaining(raining);
  }

  setEmotesEnabled(enabled: boolean) {
    this.crowd.setEmotesEnabled(enabled);
  }

  setCrowdMode(mode: CrowdDensityMode) {
    this.crowd.setCrowdMode(mode);
  }

  /**
   * Resolves a followed customer/car/kapcai into a live camera target, with automatic seamless handoff:
   * - Following an arriving car/kapcai automatically hands off to its customer once parked!
   * - Following a customer automatically hands off back to their car/kapcai once they board to depart!
   */
  resolveFollowEntity(entity: FollowableEntity): ResolvedFollowTarget | null {
    if (entity.kind === "customer") {
      const info = this.crowd.getCustomerFollowInfo(entity.id);
      if (!info) return null;
      if (info.visible) {
        return {
          entity,
          pos: [info.x, info.y, info.z],
          yaw: info.yaw,
          label: info.label,
          distance: 3.3,
          height: 1.95,
        };
      }
      if (info.boardedVehicle) {
        const veh = this.traffic.getVehicleFollowInfo(info.boardedVehicle.kind, info.boardedVehicle.vehicleId);
        if (veh && veh.visible) {
          return {
            entity: { kind: info.boardedVehicle.kind, id: info.boardedVehicle.vehicleId },
            pos: [veh.x, veh.y, veh.z],
            yaw: veh.yaw,
            label: veh.label,
            distance: info.boardedVehicle.kind === "car" ? 6.8 : 4.8,
            height: info.boardedVehicle.kind === "car" ? 2.9 : 2.3,
          };
        }
      }
      return null;
    }

    const veh = this.traffic.getVehicleFollowInfo(entity.kind, entity.id);
    if (!veh || !veh.visible) return null;
    // Once vehicle parks and owner steps out to shop, seamlessly hand off to the customer!
    if (veh.state === "parked_owner_shopping" && veh.ownerCustomerId !== null) {
      const cust = this.crowd.getCustomerFollowInfo(veh.ownerCustomerId);
      if (cust && cust.visible) {
        return {
          entity: { kind: "customer", id: veh.ownerCustomerId },
          pos: [cust.x, cust.y, cust.z],
          yaw: cust.yaw,
          label: `${cust.label} · ${veh.label}`,
          distance: 3.3,
          height: 1.95,
        };
      }
    }
    return {
      entity,
      pos: [veh.x, veh.y, veh.z],
      yaw: veh.yaw,
      label: veh.label,
      distance: entity.kind === "car" ? 6.8 : 4.8,
      height: entity.kind === "car" ? 2.9 : 2.3,
    };
  }

  enqueueEvents(events: ShopTimelineEvent[], { isReplay = false } = {}) {
    if (events.length === 0) return;
    if (isReplay) {
      this.stopReplay();
      this.replayMode = true;
      this.replayTotal = events.length;
      this.replayCompleted = 0;
      this.eventQueue = [...events];
    } else {
      // Avoid duplicates
      const existingIds = new Set([
        ...(this.activeEvent ? [this.activeEvent.id] : []),
        ...this.eventQueue.map((e) => e.id),
      ]);
      for (const ev of events) {
        if (!existingIds.has(ev.id)) this.eventQueue.push(ev);
      }
    }
    this.emitSnapshot(true);
  }

  stopReplay() {
    this.replayMode = false;
    this.replayTotal = 0;
    this.replayCompleted = 0;
    this.eventQueue = [];
    this.activeEvent = null;
    this.steps = [];
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.sparklePos = null;
    this.world.setHeldItem("shah", "none");
    this.world.setHeldItem("aisyah", "none");
    this.shah.carrying = "none";
    this.aisyah.carrying = "none";
    this.world.pickupCustomer.visible = false;
    this.world.pickupBag.visible = false;
    this.world.riderPerson.visible = false;
    this.world.riderScooter.visible = false;
    this.scooterState = "hidden";
    this.crowd.setPickupCounterBusy(false);
    this.emitSnapshot(true);
  }

  private sendActorTo(actor: ActorState, node: NodeId, arrivalMode: ActorAnimMode, subLabel: string | null) {
    actor.path = findPath(actor.group.position.x, actor.group.position.z, node);
    actor.targetFace = NODES[node].face ?? null;
    actor.mode = arrivalMode;
    actor.statusSub = subLabel;
    if (actor.group.userData.tag) {
      people.setTagSub(actor.group.userData.tag, subLabel);
    }
  }

  private buildStoryForEvent(ev: ShopTimelineEvent): StoryStep[] {
    const v: ShopBouquetVariant = ev.variant;
    const speedScale = this.replayMode && this.replayTotal > 4 ? 0.8 : 1;
    const dur = (s: number) => Math.max(1.4, s * speedScale);

    switch (ev.kind) {
      case "new_order":
      case "quotation":
        return [
          {
            duration: dur(2.8),
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.sendActorTo(this.aisyah, "counter_back", "counter", `Checking ${ev.orderNo}`);
              this.world.showFloatingToast(`New Order · ${ev.orderNo}`, [2.6, 2.35, -8.3], PLUM);
            },
          },
          {
            duration: dur(3.0),
            onStart: () => {
              this.sendActorTo(this.aisyah, "board_spot", "counter", `Pinning ${ev.orderNo}`);
              this.world.showFloatingToast(`Pinned ${ev.orderNo} to Board`, [0, 3.0, -15.4], "#3f78b5");
            },
          },
        ];

      case "payment":
        return [
          {
            duration: dur(3.2),
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.sendActorTo(this.aisyah, "counter_back", "counter", `Payment ${ev.orderNo}`);
              this.world.showFloatingToast(`Deposit Received · ${ev.orderNo}`, [2.6, 2.4, -8.3], "#2e8b57");
            },
          },
          {
            duration: dur(2.0),
            onStart: () => {
              this.aisyah.mode = "wave";
            },
          },
        ];

      case "confirmed":
        return [
          {
            duration: dur(3.2),
            onStart: () => {
              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.sendActorTo(this.shah, "stock_spot", "idle", `Picking ${ev.design}`);
              this.world.showFloatingToast(`Fetching Kit · ${ev.orderNo}`, [-4.9, 2.35, -9.4], PLUM);
            },
          },
          {
            duration: dur(3.4),
            onStart: () => {
              this.world.setHeldItem("shah", "kit", v);
              this.shah.carrying = "box";
              this.sendActorTo(this.shah, "assembly_back", "work", `Prepping ${ev.orderNo}`);
            },
          },
          {
            duration: dur(1.4),
            onStart: () => {
              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.shah.mode = "work";
            },
          },
        ];

      case "assembly":
        return [
          {
            duration: dur(4.2),
            sparkleAt: [-1.4, 1.08, -13.65],
            onStart: () => {
              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.sendActorTo(this.shah, "assembly_back", "work", `Building ${ev.orderNo}`);
              this.world.showFloatingToast(`Building Bricks · ${ev.orderNo}`, [-1.4, 2.25, -13.6], "#d9862b");
            },
          },
        ];

      case "ready":
        return [
          {
            duration: dur(3.4),
            sparkleAt: [1.95, 1.08, -13.6],
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.sendActorTo(this.aisyah, "wrapping_back", "wrap", `Wrapping ${ev.orderNo}`);
              this.world.showFloatingToast(`Wrapping & Card · ${ev.orderNo}`, [2.1, 2.25, -13.6], PLUM);
            },
          },
          {
            duration: dur(3.6),
            onStart: () => {
              this.world.setHeldItem("aisyah", "bouquet", v);
              this.aisyah.carrying = "bouquet";
              this.sendActorTo(this.aisyah, "ready_spot", "handover", `Shelving ${ev.orderNo}`);
            },
          },
          {
            duration: dur(1.6),
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.aisyah.mode = "idle";
              this.world.showFloatingToast(`Ready on Shelf · ${ev.orderNo}`, [5.1, 2.35, -9.05], "#2e8b57");
            },
          },
        ];

      case "pickup_handover":
        return [
          {
            duration: dur(3.8),
            onStart: () => {
              // Reserve primary counter spot for real pickup customer
              this.crowd.setPickupCounterBusy(true);
              // Customer walks in through front glass doors; Aisyah fetches order from READY shelf
              this.world.pickupCustomer.visible = true;
              this.world.pickupBag.visible = false;
              this.world.pickupCustomer.position.set(0.35, 0, 4.4);
              this.world.pickupCustomer.rotation.y = PI;
              this.sendActorTo(this.guest, "counter_front", "idle", null);

              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.sendActorTo(this.aisyah, "ready_spot", "idle", `Collecting ${ev.orderNo}`);
              this.world.showFloatingToast(`Pickup Arrived · ${ev.firstName}`, [1.2, 2.2, -3.5], PLUM);
            },
          },
          {
            duration: dur(2.8),
            onStart: () => {
              this.world.setHeldItem("aisyah", "bouquet", v);
              this.aisyah.carrying = "bouquet";
              this.sendActorTo(this.aisyah, "counter_back", "handover", `Handing ${ev.orderNo}`);
            },
          },
          {
            duration: dur(2.2),
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
              this.aisyah.mode = "wave";
              this.world.pickupBag.visible = true;
              this.world.showFloatingToast(`Handed Over · ${ev.orderNo}`, [2.6, 2.4, -8.3], "#2e8b57");
            },
          },
          {
            duration: dur(3.6),
            onStart: () => {
              this.sendActorTo(this.guest, "entrance_out", "idle", null);
            },
          },
          {
            duration: 0.2,
            onStart: () => {
              this.world.pickupCustomer.visible = false;
              this.world.pickupBag.visible = false;
              this.crowd.setPickupCounterBusy(false);
            },
          },
        ];

      case "rider_handover":
        return [
          {
            duration: dur(3.4),
            onStart: () => {
              // Delivery scooter pulls into the yellow RIDER bay on the side street!
              this.scooterZ = -29;
              this.scooterState = "arriving";
              this.world.riderScooter.visible = true;
              this.world.riderScooter.position.set(8.0, 0.08, this.scooterZ);
              this.world.riderScooter.rotation.y = 0;
              this.world.riderPerson.visible = false;

              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.sendActorTo(this.shah, "ready_spot", "idle", `Getting ${ev.orderNo}`);
              this.world.showFloatingToast(`Rider Arriving · ${ev.orderNo}`, [6.8, 2.5, -12.2], GOLD);
            },
          },
          {
            duration: dur(2.8),
            onStart: () => {
              this.scooterState = "parked";
              this.world.riderScooter.position.set(8.0, 0.08, -13.6);
              this.world.riderPerson.visible = true;
              this.world.riderPerson.position.set(7.05, 0.08, -11.8);
              this.world.riderPerson.rotation.y = -PI / 2;
              this.rider.mode = "idle";

              this.world.setHeldItem("shah", "bag", v);
              this.shah.carrying = "bouquet";
              this.sendActorTo(this.shah, "rider_inside", "handover", `Passing to Rider`);
            },
          },
          {
            duration: dur(2.0),
            onStart: () => {
              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.shah.mode = "wave";
              this.rider.mode = "wave";
              this.world.showFloatingToast(`Dispatched · ${ev.orderNo}`, [6.2, 2.4, -11.8], "#2e8b57");
            },
          },
          {
            duration: dur(3.0),
            onStart: () => {
              this.world.riderPerson.visible = false;
              this.scooterState = "leaving";
            },
          },
          {
            duration: 0.2,
            onStart: () => {
              this.scooterState = "hidden";
              this.world.riderScooter.visible = false;
            },
          },
        ];

      case "completed":
        return [
          {
            duration: dur(2.8),
            onStart: () => {
              this.sendActorTo(this.shah, "assembly_back", "celebrate", `Done · ${ev.orderNo}`);
              this.sendActorTo(this.aisyah, "wrapping_back", "celebrate", `Done · ${ev.orderNo}`);
              this.world.showFloatingToast(`Completed · ${ev.orderNo}!`, [0, 3.0, -15.4], "#2e8b57");
            },
          },
        ];

      case "cancelled":
        return [
          {
            duration: dur(3.0),
            onStart: () => {
              this.world.setHeldItem("aisyah", "kit", v);
              this.aisyah.carrying = "box";
              this.sendActorTo(this.aisyah, "stock_spot", "idle", `Returning kit`);
              this.world.showFloatingToast(`Cancelled · ${ev.orderNo}`, [-4.9, 2.35, -9.4], "#b91c1c");
            },
          },
          {
            duration: dur(1.2),
            onStart: () => {
              this.world.setHeldItem("aisyah", "none");
              this.aisyah.carrying = "none";
            },
          },
        ];
    }
  }

  private startNextEvent() {
    const next = this.eventQueue.shift() ?? null;
    this.activeEvent = next;
    this.sparklePos = null;
    if (!next) {
      if (this.replayMode) {
        this.replayMode = false;
        this.replayTotal = 0;
        this.replayCompleted = 0;
      }
      this.ambientTimer = 2.5;
      this.emitSnapshot(true);
      return;
    }

    shopSound.playForEvent(next.kind);
    this.steps = this.buildStoryForEvent(next);
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.steps[0]?.onStart?.();
    this.sparklePos = this.steps[0]?.sparkleAt ?? null;
    this.emitSnapshot(true);
  }

  private runAmbientBeat() {
    const beats: Array<() => void> = [
      () => {
        this.sendActorTo(this.shah, "assembly_back", "work", "At Assembly");
        this.sendActorTo(this.aisyah, "wrapping_back", "wrap", "At Wrapping");
      },
      () => {
        this.sendActorTo(this.aisyah, "counter_back", "counter", "At Counter");
      },
      () => {
        this.sendActorTo(this.shah, "stock_spot", "idle", "Checking Stock");
      },
      () => {
        this.sendActorTo(this.aisyah, "ready_spot", "idle", "Checking Ready");
      },
      () => {
        this.sendActorTo(this.shah, "board_spot", "idle", "Checking Board");
        this.sendActorTo(this.aisyah, "wrapping_back", "wrap", "Tidying Ribbon");
      },
      () => {
        this.sendActorTo(this.shah, "assembly_back", "work", "Building Bricks");
        this.sendActorTo(this.aisyah, "display_spot", "idle", "Arranging Display");
      },
    ];
    const fn = beats[this.ambientCursor % beats.length];
    this.ambientCursor += 1;
    fn();
  }

  private stepActor(actor: ActorState, dt: number) {
    const speed = actor.baseSpeed * (this.hasOverdue ? 1.28 : 1);
    let animMode: ActorAnimMode = actor.mode;

    if (actor.path.length > 0) {
      const target = actor.path[0];
      const dx = target.x - actor.group.position.x;
      const dz = target.z - actor.group.position.z;
      const dist = Math.hypot(dx, dz);
      const step = speed * dt;
      if (dist <= step + 0.03) {
        actor.group.position.x = target.x;
        actor.group.position.z = target.z;
        actor.path.shift();
      } else {
        actor.group.position.x += (dx / dist) * step;
        actor.group.position.z += (dz / dist) * step;
        const desiredYaw = Math.atan2(dx, dz);
        const diff = normalizeAngle(desiredYaw - actor.group.rotation.y);
        actor.group.rotation.y += diff * Math.min(1, dt * 8.5);
      }
      animMode = "walk";
    } else if (actor.targetFace !== null) {
      const diff = normalizeAngle(actor.targetFace - actor.group.rotation.y);
      actor.group.rotation.y += diff * Math.min(1, dt * 7);
    }

    people.animatePerson(actor.group, animMode, this.elapsed, dt, {
      carrying: actor.carrying,
      hurry: this.hasOverdue,
      phaseOffset: actor.phaseOffset,
    });
  }

  update(dt: number) {
    this.elapsed += dt;

    // Advance event sequencer or ambient cozy routine
    if (this.activeEvent) {
      this.stepTimer += dt;
      const current = this.steps[this.stepIdx];
      if (!current || this.stepTimer >= current.duration) {
        this.stepIdx += 1;
        this.stepTimer = 0;
        if (this.stepIdx >= this.steps.length) {
          if (this.replayMode) this.replayCompleted += 1;
          this.startNextEvent();
        } else {
          this.steps[this.stepIdx].onStart?.();
          this.sparklePos = this.steps[this.stepIdx].sparkleAt ?? null;
        }
      }
    } else if (this.eventQueue.length > 0) {
      this.startNextEvent();
    } else {
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = this.hasOverdue ? 7 : 10.5;
        this.runAmbientBeat();
      }
    }

    // Animate delivery scooter smoothly along the side street
    if (this.scooterState === "arriving") {
      this.scooterZ = Math.min(-13.6, this.scooterZ + dt * 5.8);
      this.world.riderScooter.position.set(8.0, 0.08, this.scooterZ);
    } else if (this.scooterState === "leaving") {
      this.scooterZ += dt * 7.2;
      this.world.riderScooter.position.set(8.0, 0.08, this.scooterZ);
    }

    // Return Aisyah gently to counter pose after waving goodbye to an ambient customer
    if (this.aisyahWaveTimer > 0) {
      this.aisyahWaveTimer -= dt;
      if (this.aisyahWaveTimer <= 0 && !this.activeEvent && this.aisyah.path.length === 0 && this.aisyah.mode === "wave") {
        this.aisyah.mode = "counter";
      }
    }

    // Animate actors at 60fps
    this.stepActor(this.shah, dt);
    this.stepActor(this.aisyah, dt);
    if (this.world.pickupCustomer.visible) this.stepActor(this.guest, dt);
    if (this.world.riderPerson.visible) this.stepActor(this.rider, dt);

    // Update living exterior traffic (cars + kapcai) and ambient indoor/outdoor customers
    this.traffic.update(dt);
    this.crowd.update(dt);

    // Automatic front glass double doors: open smoothly when anyone approaches doorway (0, 0.2)
    let closestDoor = this.crowd.getClosestDoorDistance();
    const checkActorDoor = (g: THREE_NS.Group) => {
      if (!g.visible) return;
      const d = Math.hypot(g.position.x - 0, g.position.z - 0.2);
      if (d < closestDoor) closestDoor = d;
    };
    checkActorDoor(this.world.pickupCustomer);
    checkActorDoor(this.shah.group);
    checkActorDoor(this.aisyah.group);
    const doorThreshold = this.shopClosed ? 1.5 : 2.35;
    const targetDoor = closestDoor < doorThreshold ? 1 : 0;
    this.doorOpen += (targetDoor - this.doorOpen) * Math.min(1, dt * 5.8);
    this.world.setDoorOpen(this.doorOpen);

    // Update sparkles & floating toasts
    this.world.updateVisualEffects(this.elapsed, dt, this.sparklePos);

    this.emitSnapshot(false);
  }

  getSnapshot(): DirectorSnapshot {
    let activeActorPos: [number, number, number] | null = null;
    let activeStation: ShopStationId | null = null;

    if (this.activeEvent) {
      const targetGroup =
        this.activeEvent.actor === "shah" ? this.shah.group : this.aisyah.group;
      activeActorPos = [targetGroup.position.x, 1.3, targetGroup.position.z];
      switch (this.activeEvent.kind) {
        case "new_order":
        case "quotation":
        case "payment":
          activeStation = "counter";
          break;
        case "confirmed":
          activeStation = "stock";
          break;
        case "assembly":
          activeStation = "assembly";
          break;
        case "ready":
          activeStation = "wrapping";
          break;
        case "pickup_handover":
        case "rider_handover":
          activeStation = "ready";
          break;
        case "completed":
        case "cancelled":
          activeStation = "board";
          break;
      }
    } else {
      activeActorPos = [
        (this.shah.group.position.x + this.aisyah.group.position.x) / 2,
        1.3,
        (this.shah.group.position.z + this.aisyah.group.position.z) / 2,
      ];
    }

    const replayProgress =
      this.replayMode && this.replayTotal > 0
        ? Math.min(1, (this.replayCompleted + (this.steps.length > 0 ? this.stepIdx / this.steps.length : 0)) / this.replayTotal)
        : 0;

    const counts = this.crowd.getActiveCounts();
    const bays = this.traffic.getBayOccupancy();

    return {
      activeEvent: this.activeEvent,
      queueLength: this.eventQueue.length,
      replayActive: this.replayMode,
      replayIndex: Math.min(this.replayTotal, this.replayCompleted + (this.activeEvent ? 1 : 0)),
      replayTotal: this.replayTotal,
      replayProgress,
      activeActorPos,
      activeStation,
      crowdStats: {
        inside: counts.inside,
        parkedCars: bays.carBays,
        parkedMotos: bays.motoBays,
      },
    };
  }

  private emitSnapshot(force: boolean) {
    if (!this.onChange) return;
    const snap = this.getSnapshot();
    const key = `${snap.activeEvent?.id ?? ""}|${snap.queueLength}|${snap.replayActive}|${snap.replayIndex}|${Math.round(snap.replayProgress * 20)}|${snap.crowdStats.inside}|${snap.crowdStats.parkedCars}|${snap.crowdStats.parkedMotos}`;
    if (force || key !== this.lastSnapKey) {
      this.lastSnapKey = key;
      this.onChange(snap);
    }
  }
}
