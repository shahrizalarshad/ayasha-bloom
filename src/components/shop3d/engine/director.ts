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
  | "back_wall_l"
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
  | "plant_palm"
  | "lounge_tea"
  | "counter_front"
  | "counter_approach"
  | "center_hall"
  | "display_spot"
  | "plant_monstera"
  | "entrance_in"
  | "entrance_out";

type Waypoint = { x: number; z: number; face?: number };

const NODES: Record<NodeId, Waypoint> = {
  assembly_back: { x: -1.55, z: -14.42, face: 0 },
  back_wall_l: { x: -1.55, z: -15.15 },
  board_spot: { x: 0.25, z: -15.15, face: PI },
  wrapping_back: { x: 1.95, z: -14.42, face: 0 },
  back_aisle_l: { x: -3.2, z: -11.75 },
  back_aisle_mid: { x: 0.35, z: -11.75 },
  back_aisle_r: { x: 4.55, z: -11.75 },
  stock_spot: { x: -4.55, z: -9.4, face: -PI / 2 },
  ready_spot: { x: 4.78, z: -9.05, face: PI / 2 },
  counter_back: { x: 2.6, z: -9.15, face: 0 },
  rider_inside: { x: 5.32, z: -11.8, face: PI / 2 },
  lounge_pass: { x: 4.45, z: -6.9 },
  plant_palm: { x: 4.58, z: -6.25, face: PI / 2 },
  lounge_tea: { x: 3.55, z: -5.15, face: -2.2 },
  counter_front: { x: 2.35, z: -7.15, face: PI },
  counter_approach: { x: 2.35, z: -5.65 },
  center_hall: { x: 0.85, z: -5.55 },
  display_spot: { x: -0.75, z: -3.3, face: -PI / 2 },
  plant_monstera: { x: -4.45, z: -5.4, face: -PI / 2 },
  entrance_in: { x: 0.65, z: -1.5 },
  entrance_out: { x: 0.78, z: 4.4 },
};

const EDGES: [NodeId, NodeId][] = [
  ["assembly_back", "back_wall_l"],
  ["back_wall_l", "board_spot"],
  ["board_spot", "wrapping_back"],
  ["board_spot", "back_aisle_mid"],
  ["back_aisle_mid", "back_aisle_l"],
  ["back_aisle_mid", "back_aisle_r"],
  ["back_aisle_l", "stock_spot"],
  ["back_aisle_r", "ready_spot"],
  ["back_aisle_r", "rider_inside"],
  ["ready_spot", "counter_back"],
  ["ready_spot", "lounge_pass"],
  ["lounge_pass", "plant_palm"],
  ["lounge_pass", "lounge_tea"],
  ["lounge_pass", "counter_front"],
  ["lounge_tea", "counter_approach"],
  ["counter_front", "counter_approach"],
  ["counter_approach", "center_hall"],
  ["center_hall", "display_spot"],
  ["display_spot", "plant_monstera"],
  ["stock_spot", "plant_monstera"],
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

export type CozyActivityKind = "tea" | "water" | "tidy";

type ActorAnimMode =
  | "idle"
  | "walk"
  | "work"
  | "wrap"
  | "counter"
  | "handover"
  | "wave"
  | "celebrate"
  | "carry"
  | "water"
  | "tidy"
  | "tea"
  | "tea_sit";

type ActorState = {
  group: THREE_NS.Group;
  path: Waypoint[];
  targetFace: number | null;
  mode: ActorAnimMode;
  carrying: "none" | "box" | "bouquet" | "bag";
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

type ScooterRig = {
  body: THREE_NS.Group;
  steerPivot: THREE_NS.Group | null;
  frontWheel: THREE_NS.Group;
  rearWheel: THREE_NS.Group;
  wheelRadius: number;
  setKickstand: (down: boolean) => void;
  setLights: (on: boolean) => void;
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
  private scooterX = 10.3;
  private scooterZ = -32;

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
  private doorChimeArmed = true;
  private sideDoorOpen = 0;
  private ambientTimer = 4.5;
  private ambientCursor = 0;
  private aisyahWaveTimer = 0;
  private elapsed = 0;

  // Cozy idle routine state (watering plants, tidying shelves, lounge tea break)
  private shahSeatId: string | null = null;
  private shahSeatH = 0.43;
  private shahStandAnchor: { x: number; z: number } | null = null;
  private activeWaterAt: [number, number, number] | null = null;
  private activeWaterWho: "shah" | "aisyah" | null = null;
  private waterSfxPlayed = false;
  private activeTeaBreak = false;
  private teaClinkPlayed = false;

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

  private getScooterRig(): ScooterRig | undefined {
    return this.world.riderScooter.userData?.scooter as ScooterRig | undefined;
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
    this.guest.carrying = "none";
    this.world.pickupCustomer.visible = false;
    this.world.pickupBag.visible = false;
    this.world.riderPerson.visible = false;
    this.world.riderMounted.visible = false;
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
              this.guest.carrying = "none";
              this.world.pickupCustomer.position.set(0.78, 0.02, 4.4);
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
              this.guest.carrying = "bag";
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
              this.guest.carrying = "none";
              this.crowd.setPickupCounterBusy(false);
            },
          },
        ];

      case "rider_handover":
        return [
          {
            duration: dur(3.4),
            onStart: () => {
              // Delivery scooter with mounted rider cruises down the side road lane (x = 10.3) and pulls up curbside!
              const rig = this.getScooterRig();
              this.scooterX = 10.3;
              this.scooterZ = -32;
              this.scooterState = "arriving";
              this.world.riderScooter.visible = true;
              this.world.riderScooter.position.set(this.scooterX, 0.02, this.scooterZ);
              this.world.riderScooter.rotation.y = 0;
              this.world.riderMounted.visible = true;
              this.world.riderPerson.visible = false;
              if (rig) {
                rig.body.rotation.z = 0;
                rig.setKickstand(false);
                rig.setLights(true);
              }

              this.world.setHeldItem("shah", "none");
              this.shah.carrying = "none";
              this.sendActorTo(this.shah, "ready_spot", "idle", `Getting ${ev.orderNo}`);
              this.world.showFloatingToast(`Rider Arriving · ${ev.orderNo}`, [6.8, 2.5, -12.2], GOLD);
            },
          },
          {
            duration: dur(2.8),
            onStart: () => {
              const rig = this.getScooterRig();
              this.scooterState = "parked";
              this.scooterX = 9.45;
              this.scooterZ = -13.6;
              this.world.riderScooter.position.set(this.scooterX, 0.02, this.scooterZ);
              this.world.riderScooter.rotation.y = 0.08;
              this.world.riderMounted.visible = false;
              if (rig) {
                rig.body.rotation.z = -0.12;
                if (rig.steerPivot) rig.steerPivot.rotation.y = 0.22;
                rig.setKickstand(true);
                rig.setLights(false);
              }
              this.world.riderPerson.visible = true;
              this.world.riderPerson.position.set(8.15, 0.08, -13.1);
              this.rider.path = [{ x: 7.15, z: -11.8, face: -PI / 2 }];
              this.rider.targetFace = -PI / 2;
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
              const rig = this.getScooterRig();
              this.world.riderPerson.visible = false;
              this.world.riderMounted.visible = true;
              if (rig) {
                rig.body.rotation.z = 0;
                if (rig.steerPivot) rig.steerPivot.rotation.y = 0;
                rig.setKickstand(false);
                rig.setLights(true);
              }
              this.scooterState = "leaving";
            },
          },
          {
            duration: 0.2,
            onStart: () => {
              this.scooterState = "hidden";
              this.world.riderScooter.visible = false;
              this.world.riderMounted.visible = false;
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

  private clearCozyRoutine() {
    if (this.shahSeatId) {
      this.crowd.releaseStaffSeat(this.shahSeatId);
      this.shahSeatId = null;
      if (this.shahStandAnchor) {
        this.shah.group.position.set(this.shahStandAnchor.x, 0, this.shahStandAnchor.z);
        this.shahStandAnchor = null;
      }
    }
    if (this.activeWaterWho) {
      this.world.setHeldItem(this.activeWaterWho, "none");
    }
    if (this.activeTeaBreak) {
      this.world.setHeldItem("shah", "none");
      this.world.setHeldItem("aisyah", "none");
    }
    this.activeWaterAt = null;
    this.activeWaterWho = null;
    this.waterSfxPlayed = false;
    this.activeTeaBreak = false;
    this.teaClinkPlayed = false;
  }

  /** Trigger a cozy idle routine immediately (e.g. from Test Scenes menu or ambient cycle). */
  triggerCozyActivity(kind: CozyActivityKind) {
    if (this.activeEvent) {
      this.stopReplay();
    }
    this.clearCozyRoutine();
    this.ambientTimer = 18;

    if (kind === "water") {
      // Alternate who waters & which plant (Aisyah waters monstera, Shah waters palm beside lounge)
      const useMonstera = this.ambientCursor % 2 === 0;
      this.ambientCursor += 1;
      if (useMonstera) {
        this.activeWaterWho = "aisyah";
        this.activeWaterAt = [-5.22, 0.92, -5.4];
        this.world.setHeldItem("aisyah", "watering_can");
        this.sendActorTo(this.aisyah, "plant_monstera", "water", "Watering Plants");
        this.sendActorTo(this.shah, "stock_spot", "tidy", "Tidying Kit Stock");
      } else {
        this.activeWaterWho = "shah";
        this.activeWaterAt = [5.32, 0.96, -6.28];
        this.world.setHeldItem("shah", "watering_can");
        this.sendActorTo(this.shah, "plant_palm", "water", "Watering Palm");
        this.sendActorTo(this.aisyah, "display_spot", "tidy", "Arranging Bouquets");
      }
      return;
    }

    if (kind === "tea") {
      this.activeTeaBreak = true;
      this.teaClinkPlayed = false;
      this.world.setHeldItem("shah", "tea_mug");
      this.world.setHeldItem("aisyah", "tea_mug");

      // Reserve a free lounge seat for Shah so he never overlaps a sitting customer
      const seat = this.crowd.reserveStaffSeat(["armchair_2", "armchair_1", "sofa_2", "sofa_1"]);
      if (seat) {
        this.shahSeatId = seat.id;
        this.shahSeatH = seat.seatH;
        this.shahStandAnchor = { x: seat.approachX, z: seat.approachZ };
        const approach = findPath(this.shah.group.position.x, this.shah.group.position.z, "lounge_tea");
        approach.push({ x: seat.approachX, z: seat.approachZ });
        approach.push({ x: seat.x, z: seat.z, face: seat.face });
        this.shah.path = approach;
        this.shah.targetFace = seat.face;
        this.shah.mode = "tea_sit";
        this.shah.statusSub = "Tea Break";
        people.setTagSub(this.shah.group.userData.tag, "Tea Break ☕");

        // Aisyah stands cozily beside the coffee table facing Shah
        const ax = seat.x < 4 ? 3.55 : 4.25;
        const az = seat.z < -3.7 ? -5.15 : -2.35;
        const faceShah = Math.atan2(seat.x - ax, seat.z - az);
        const aPath = findPath(this.aisyah.group.position.x, this.aisyah.group.position.z, "lounge_tea");
        aPath.push({ x: ax, z: az, face: faceShah });
        this.aisyah.path = aPath;
        this.aisyah.targetFace = faceShah;
        this.aisyah.mode = "tea";
        this.aisyah.statusSub = "Tea Break";
        people.setTagSub(this.aisyah.group.userData.tag, "Tea Break ☕");
      } else {
        // Fallback when all lounge seats are occupied by guests: cozy standing tea chat by lounge corner
        const sPath = findPath(this.shah.group.position.x, this.shah.group.position.z, "lounge_tea");
        sPath.push({ x: 3.35, z: -5.45, face: 0.72 });
        this.shah.path = sPath;
        this.shah.targetFace = 0.72;
        this.shah.mode = "tea";
        this.shah.statusSub = "Tea Break";
        people.setTagSub(this.shah.group.userData.tag, "Tea Break ☕");

        const aPath = findPath(this.aisyah.group.position.x, this.aisyah.group.position.z, "lounge_tea");
        aPath.push({ x: 4.1, z: -4.95, face: -2.42 });
        this.aisyah.path = aPath;
        this.aisyah.targetFace = -2.42;
        this.aisyah.mode = "tea";
        this.aisyah.statusSub = "Tea Break";
        people.setTagSub(this.aisyah.group.userData.tag, "Tea Break ☕");
      }
      return;
    }

    // "tidy": Tidying shelves & fluffing display bouquets
    this.sendActorTo(this.shah, "stock_spot", "tidy", "Tidying Kit Stock");
    this.sendActorTo(this.aisyah, "display_spot", "tidy", "Tidying Display");
  }

  private startNextEvent() {
    this.clearCozyRoutine();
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
    this.clearCozyRoutine();
    const beats: Array<() => void> = [
      () => {
        this.sendActorTo(this.shah, "assembly_back", "work", "At Assembly");
        this.sendActorTo(this.aisyah, "wrapping_back", "wrap", "At Wrapping");
      },
      () => {
        // Cozy plant care + shelf tidying
        this.triggerCozyActivity("water");
      },
      () => {
        this.sendActorTo(this.aisyah, "counter_back", "counter", "At Counter");
        this.sendActorTo(this.shah, "stock_spot", "tidy", "Tidying Kit Stock");
      },
      () => {
        // Cozy tea break together in the lounge when no overdue rush!
        if (!this.hasOverdue) {
          this.triggerCozyActivity("tea");
        } else {
          this.sendActorTo(this.shah, "assembly_back", "work", "Rush Assembly");
          this.sendActorTo(this.aisyah, "wrapping_back", "wrap", "Rush Wrapping");
        }
      },
      () => {
        this.sendActorTo(this.shah, "board_spot", "idle", "Checking Board");
        this.sendActorTo(this.aisyah, "ready_spot", "tidy", "Checking Ready");
      },
      () => {
        this.sendActorTo(this.shah, "assembly_back", "work", "Building Bricks");
        this.sendActorTo(this.aisyah, "display_spot", "tidy", "Arranging Display");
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
      seatH: actor === this.shah ? this.shahSeatH : 0.43,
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
        this.ambientTimer = this.hasOverdue ? 7 : 12.5;
        this.runAmbientBeat();
      }
    }

    // Animate delivery scooter along the side street road lane (x = 10.3 -> curbside x = 9.45) with real wheel spin!
    const scooterRig = this.getScooterRig();
    if (this.scooterState === "arriving") {
      const prevZ = this.scooterZ;
      const prevX = this.scooterX;
      this.scooterZ = Math.min(-13.6, this.scooterZ + dt * 5.8);
      // Smoothly pull curbside beside the yellow RIDER bay in the last 6m
      const pullProgress = Math.max(0, Math.min(1, (this.scooterZ + 19.6) / 6.0));
      const targetX = 10.3 - pullProgress * 0.85;
      this.scooterX += (targetX - this.scooterX) * Math.min(1, dt * 6);
      const stepDist = Math.hypot(this.scooterX - prevX, this.scooterZ - prevZ);
      this.world.riderScooter.position.set(this.scooterX, 0.02, this.scooterZ);
      this.world.riderScooter.rotation.y = stepDist > 0.001 ? Math.atan2(this.scooterX - prevX, this.scooterZ - prevZ) : 0;
      if (scooterRig) {
        const spin = stepDist / Math.max(scooterRig.wheelRadius, 0.15);
        scooterRig.frontWheel.rotation.x += spin;
        scooterRig.rearWheel.rotation.x += spin;
      }
    } else if (this.scooterState === "leaving") {
      const prevZ = this.scooterZ;
      const prevX = this.scooterX;
      this.scooterZ += dt * 7.2;
      this.scooterX += (10.3 - this.scooterX) * Math.min(1, dt * 3.5);
      const stepDist = Math.hypot(this.scooterX - prevX, this.scooterZ - prevZ);
      this.world.riderScooter.position.set(this.scooterX, 0.02, this.scooterZ);
      this.world.riderScooter.rotation.y = stepDist > 0.001 ? Math.atan2(this.scooterX - prevX, this.scooterZ - prevZ) : 0;
      if (scooterRig) {
        const spin = stepDist / Math.max(scooterRig.wheelRadius, 0.15);
        scooterRig.frontWheel.rotation.x += spin;
        scooterRig.rearWheel.rotation.x += spin;
      }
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
    const prevDoor = this.doorOpen;
    this.doorOpen += (targetDoor - this.doorOpen) * Math.min(1, dt * 5.8);
    this.world.setDoorOpen(this.doorOpen);
    if (this.doorChimeArmed && prevDoor < 0.32 && this.doorOpen >= 0.32) {
      this.doorChimeArmed = false;
      shopSound.playDoorChime();
    } else if (!this.doorChimeArmed && this.doorOpen < 0.12) {
      this.doorChimeArmed = true;
    }

    // Automatic side RIDER glass door at (6.3, -11.8): opens smoothly during rider handover
    const shahSideDist = Math.hypot(this.shah.group.position.x - 6.3, this.shah.group.position.z + 11.8);
    const riderSideDist = this.world.riderPerson.visible
      ? Math.hypot(this.world.riderPerson.position.x - 6.3, this.world.riderPerson.position.z + 11.8)
      : Infinity;
    const targetSideDoor = Math.min(shahSideDist, riderSideDist) < 1.85 ? 1 : 0;
    this.sideDoorOpen += (targetSideDoor - this.sideDoorOpen) * Math.min(1, dt * 5.5);
    this.world.setSideDoorOpen(this.sideDoorOpen);

    // Compute live cozy visual + sound cues (water droplets & warm tea steam)
    let waterAt: [number, number, number] | null = null;
    if (this.activeWaterAt && this.activeWaterWho) {
      const actor = this.activeWaterWho === "shah" ? this.shah : this.aisyah;
      if (actor.path.length === 0) {
        waterAt = this.activeWaterAt;
        if (!this.waterSfxPlayed) {
          this.waterSfxPlayed = true;
          shopSound.playWaterSprinkle();
        }
      }
    }

    const teaSteamAt: Array<[number, number, number]> = [];
    if (this.activeTeaBreak) {
      const shahReady = this.shah.path.length === 0;
      const aisyahReady = this.aisyah.path.length === 0;
      if (shahReady) {
        const sy = this.shah.mode === "tea_sit" ? 0.96 : 1.24;
        teaSteamAt.push([
          this.shah.group.position.x + Math.sin(this.shah.group.rotation.y) * 0.28,
          sy,
          this.shah.group.position.z + Math.cos(this.shah.group.rotation.y) * 0.28,
        ]);
      }
      if (aisyahReady) {
        teaSteamAt.push([
          this.aisyah.group.position.x + Math.sin(this.aisyah.group.rotation.y) * 0.26,
          1.16,
          this.aisyah.group.position.z + Math.cos(this.aisyah.group.rotation.y) * 0.26,
        ]);
      }
      if (shahReady && aisyahReady && !this.teaClinkPlayed) {
        this.teaClinkPlayed = true;
        shopSound.playTeaClink();
      }
    }

    // Update sparkles, cozy droplets/steam & floating toasts
    this.world.updateVisualEffects(this.elapsed, dt, this.sparklePos, { waterAt, teaSteamAt });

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
