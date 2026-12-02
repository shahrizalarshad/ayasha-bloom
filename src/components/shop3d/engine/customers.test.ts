import type * as THREE_NS from "three";
import { describe, expect, it, vi } from "vitest";

vi.mock("./lib/index.js", () => ({
  people: {
    animatePerson: vi.fn(),
  },
}));

import {
  CustomerCrowdController,
  findPublicPath,
  PUBLIC_NODES,
  type LoungeSeatAnchor,
  type PooledCustomer,
  type PublicNodeId,
} from "./customers";
import {
  evalCubic2D,
  ShopTrafficController,
  type CarParkingBay,
  type MotoParkingBay,
  type PooledCustomerCar,
  type PooledCustomerMoto,
  type PooledRoadVehicle,
} from "./traffic";

type MockVec3 = {
  x: number;
  y: number;
  z: number;
  set: (x: number, y: number, z: number) => void;
  setScalar: (v: number) => void;
};
type MockGroup = {
  position: MockVec3;
  rotation: { x: number; y: number; z: number };
  scale: MockVec3;
  visible: boolean;
  userData: Record<string, unknown>;
};

function makeMockVec(x = 0, y = 0, z = 0): MockVec3 {
  return {
    x,
    y,
    z,
    set(nx: number, ny: number, nz: number) {
      this.x = nx;
      this.y = ny;
      this.z = nz;
    },
    setScalar(v: number) {
      this.x = v;
      this.y = v;
      this.z = v;
    },
  };
}

function makeMockGroup(x = 0, y = 0, z = 0): MockGroup {
  return {
    position: makeMockVec(x, y, z),
    rotation: { x: 0, y: 0, z: 0 },
    scale: makeMockVec(1, 1, 1),
    visible: true,
    userData: {},
  };
}

function makeMockCarGroup(): {
  group: THREE_NS.Group;
  lightLog: { on: boolean; brake: boolean; night: boolean; signal: string; reverse: boolean };
} {
  const g = makeMockGroup();
  const makeWheel = (baseRy: number, spinSign: number) => {
    const w = makeMockGroup();
    const spin = makeMockGroup();
    w.userData = { baseRy, spinSign, spin };
    return w as unknown as THREE_NS.Group;
  };
  const lightLog = { on: false, brake: false, night: false, signal: "none", reverse: false };
  g.userData.car = {
    frontWheels: [makeWheel(Math.PI, -1), makeWheel(0, 1)],
    rearWheels: [makeWheel(Math.PI, -1), makeWheel(0, 1)],
    wheelRadius: 0.31,
    headMat: {},
    tailMat: {},
    setLights(on: boolean, brake = false, night = false, ext?: { signal?: string; reverse?: boolean }) {
      lightLog.on = on;
      lightLog.brake = brake;
      lightLog.night = night;
      lightLog.signal = ext?.signal ?? "none";
      lightLog.reverse = Boolean(ext?.reverse);
    },
  };
  return { group: g as unknown as THREE_NS.Group, lightLog };
}

function makeMockMotoGroup(): {
  group: THREE_NS.Group;
  body: MockGroup;
  kickstand: MockGroup;
  basketHelmet: MockGroup;
  lightLog: { on: boolean; night: boolean; signal: string };
} {
  const g = makeMockGroup();
  const body = makeMockGroup();
  const steerPivot = makeMockGroup();
  const frontWheel = makeMockGroup();
  frontWheel.userData = { spin: makeMockGroup() };
  const rearWheel = makeMockGroup();
  rearWheel.userData = { spin: makeMockGroup() };
  const kickstand = makeMockGroup();
  kickstand.visible = false;
  const basketHelmet = makeMockGroup();
  basketHelmet.visible = false;
  const lightLog = { on: false, night: false, signal: "none" };
  g.userData.moto = {
    body,
    steerPivot,
    frontWheel,
    rearWheel,
    wheelRadius: 0.285,
    kickstand,
    basketHelmet,
    headMat: {},
    tailMat: {},
    setLights(on: boolean, night = false, ext?: { signal?: string }) {
      lightLog.on = on;
      lightLog.night = night;
      lightLog.signal = ext?.signal ?? "none";
    },
  };
  return { group: g as unknown as THREE_NS.Group, body, kickstand, basketHelmet, lightLog };
}

function buildTestHarness() {
  const carBays: CarParkingBay[] = [5, 6, 7, 8, 9].map((bayIndex) => {
    const bx = -19.45 + bayIndex * 2.5;
    return {
      id: `car_bay_${bayIndex}`,
      bayIndex,
      x: bx,
      z: 7.6,
      ry: Math.PI,
      doorX: bx + 1.18,
      doorZ: 7.45,
      walkwayX: bx + 1.18,
      walkwayZ: 4.15,
    };
  });

  const motoBays: MotoParkingBay[] = [4.85, 5.8, 6.7].map((mx, idx) => ({
    id: `moto_bay_${idx}`,
    x: mx,
    z: 4.25,
    ry: Math.PI,
    dismountX: mx - 0.55,
    dismountZ: 4.25,
    walkwayX: 4.15,
    walkwayZ: 3.95,
  }));

  const carRigs = [0, 1, 2, 3].map((id) => ({ id, ...makeMockCarGroup() }));
  const customerCars: PooledCustomerCar[] = carRigs.map((c) => ({
    id: c.id,
    group: c.group,
    style: "sedan",
    color: "pearl",
    plate: `VAA ${1000 + c.id}`,
  }));

  const motoSpecs = [
    { id: 0, presetIndex: 3, color: "#1c222a" },
    { id: 1, presetIndex: 5, color: "#a42029" },
    { id: 2, presetIndex: 9, color: "#1d3d73" },
  ];
  const motoRigs = motoSpecs.map((spec) => ({
    ...spec,
    ...makeMockMotoGroup(),
    riderGroup: makeMockGroup() as unknown as THREE_NS.Group,
  }));
  const customerMotos: PooledCustomerMoto[] = motoRigs.map((m) => ({
    id: m.id,
    group: m.group,
    riderGroup: m.riderGroup,
    presetIndex: m.presetIndex,
    color: m.color,
  }));

  const roadVehicles: PooledRoadVehicle[] = [
    { id: 0, kind: "car", lane: "east", speed: 7.4, group: makeMockCarGroup().group },
    { id: 1, kind: "car", lane: "west", speed: 7.9, group: makeMockCarGroup().group },
    { id: 2, kind: "moto", lane: "east", speed: 8.6, group: makeMockMotoGroup().group },
  ];

  const loungeSeats: LoungeSeatAnchor[] = [
    { id: "sofa_0", x: 4.75, z: -3.0, seatH: 0.43, face: -Math.PI / 2, approachX: 4.15, approachZ: -3.0, gatewayNode: "aisle_lounge_mid" },
    { id: "sofa_1", x: 4.75, z: -3.7, seatH: 0.43, face: -Math.PI / 2, approachX: 4.15, approachZ: -3.7, gatewayNode: "aisle_lounge_mid" },
    { id: "armchair_1", x: 3.7, z: -2.5, seatH: 0.43, face: 0, approachX: 3.7, approachZ: -2.0, gatewayNode: "aisle_lounge_mid" },
  ];

  const emoteCalls: Array<{ customerId: number; kind: string }> = [];
  const pooledCustomers: PooledCustomer[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((presetIndex, idx) => {
    const umbrella = makeMockGroup();
    umbrella.visible = false;
    umbrella.scale.setScalar(0.1);
    const sprite = makeMockGroup();
    sprite.visible = false;
    return {
      id: idx,
      presetIndex,
      group: makeMockGroup() as unknown as THREE_NS.Group,
      bag: makeMockGroup() as unknown as THREE_NS.Group,
      canSit: ![4, 7].includes(presetIndex),
      label: `Customer #${idx + 1}`,
      umbrella: umbrella as unknown as THREE_NS.Group,
      emote: {
        sprite: sprite as unknown as THREE_NS.Sprite,
        setKind: (kind: string) => {
          emoteCalls.push({ customerId: idx, kind });
        },
      },
    };
  });

  let crowdRef: CustomerCrowdController | null = null;
  const onCustomerEnteredDoor = vi.fn();
  const onCustomerLeftCounter = vi.fn();

  const traffic = new ShopTrafficController(
    { carBays, motoBays, customerCars, customerMotos, roadVehicles },
    { onVehicleParked: (notice) => crowdRef?.handleVehicleParked(notice) ?? null },
  );

  const crowd = new CustomerCrowdController(
    { customers: pooledCustomers, loungeSeats, traffic },
    { onCustomerEnteredDoor, onCustomerLeftCounter },
  );
  crowdRef = crowd;

  return {
    traffic,
    crowd,
    carRigs,
    motoRigs,
    pooledCustomers,
    emoteCalls,
    onCustomerEnteredDoor,
    onCustomerLeftCounter,
  };
}

describe("shop3d living customers, cars & kapcai motorcycles", () => {
  it("keeps every public navigation node connected and outside the staff-only zone", () => {
    const allIds = Object.keys(PUBLIC_NODES) as PublicNodeId[];
    const origins: PublicNodeId[] = ["street_left", "street_side_far", "foyer"];

    for (const origin of origins) {
      const o = PUBLIC_NODES[origin];
      for (const target of allIds) {
        const path = findPublicPath(o.x, o.z, target);
        expect(path.length).toBeGreaterThan(0);
        const end = path[path.length - 1];
        expect(end.x).toBeCloseTo(PUBLIC_NODES[target].x, 4);
        expect(end.z).toBeCloseTo(PUBLIC_NODES[target].z, 4);
        for (const wp of path) {
          // Staff workspace begins behind z = -10.0 inside the shop footprint (|x| < 6.1)
          if (Math.abs(wp.x) < 6.1) {
            expect(wp.z).toBeGreaterThan(-10.0);
          }
          // Must never pass directly through the center five-foot way pillar at (0, 2.4)
          expect(Math.hypot(wp.x - 0, wp.z - 2.4)).toBeGreaterThan(0.5);
        }
      }
    }
  });

  it("evaluates cubic Bezier endpoints and tangents accurately for parking maneuvers", () => {
    const curve: [{ x: number; z: number }, { x: number; z: number }, { x: number; z: number }, { x: number; z: number }] = [
      { x: -6.35, z: 12.1 },
      { x: -2.5, z: 12.1 },
      { x: -1.95, z: 10.65 },
      { x: -1.95, z: 7.6 },
    ];
    const start = evalCubic2D(curve, 0);
    const end = evalCubic2D(curve, 1);
    expect(start.x).toBeCloseTo(-6.35, 5);
    expect(start.z).toBeCloseTo(12.1, 5);
    expect(start.dx).toBeGreaterThan(0);
    expect(start.dz).toBeCloseTo(0, 5);

    expect(end.x).toBeCloseTo(-1.95, 5);
    expect(end.z).toBeCloseTo(7.6, 5);
    expect(end.dx).toBeCloseTo(0, 5);
    expect(end.dz).toBeLessThan(0);
  });

  it("runs a complete coupled car & kapcai cycle: seeded shoppers exit, board, reverse out, and new vehicles park", () => {
    const h = buildTestHarness();

    // Immediately lively on startup: 2 parked cars + 1 parked kapcai + indoor shoppers
    expect(h.traffic.getBayOccupancy()).toEqual({ carBays: 2, motoBays: 1 });
    expect(h.crowd.getActiveCounts().inside).toBeGreaterThanOrEqual(3);
    expect(h.motoRigs[0].kickstand.visible).toBe(true);
    expect(h.motoRigs[0].riderGroup.visible).toBe(false);

    let sawCarLeaveAndFreeBay = false;
    let sawMotoStandUpAndRideAway = false;
    let sawBagReceived = false;
    let motoClippedCarBay9 = false;

    const dt = 0.05;
    for (let step = 0; step < 2400; step++) {
      h.traffic.update(dt);
      h.crowd.update(dt);

      // Seeded counter buyer (customer index 1) should receive a gift bag before exiting
      if (h.pooledCustomers[1].bag.visible) sawBagReceived = true;

      // Seeded Bay 8 car (car rig 1) should eventually leave and reset offstage
      if (!h.carRigs[1].group.visible && step > 100) {
        sawCarLeaveAndFreeBay = true;
      }

      // Seeded moto 0 should eventually mount rider, retract kickstand, and exit without encroaching on Car Bay 9 (x <= 4.1)
      const m0 = h.motoRigs[0];
      if (m0.riderGroup.visible && !m0.kickstand.visible && m0.group.position.z > 6.5) {
        sawMotoStandUpAndRideAway = true;
        if (m0.group.position.z < 10.2 && m0.group.position.x < 4.4) {
          motoClippedCarBay9 = true;
        }
      }

      // Occupancy invariants must never exceed physical bay counts
      const occ = h.traffic.getBayOccupancy();
      expect(occ.carBays).toBeGreaterThanOrEqual(0);
      expect(occ.carBays).toBeLessThanOrEqual(5);
      expect(occ.motoBays).toBeGreaterThanOrEqual(0);
      expect(occ.motoBays).toBeLessThanOrEqual(3);
    }

    expect(sawBagReceived).toBe(true);
    expect(sawCarLeaveAndFreeBay).toBe(true);
    expect(sawMotoStandUpAndRideAway).toBe(true);
    expect(motoClippedCarBay9).toBe(false);
    expect(h.onCustomerLeftCounter).toHaveBeenCalled();
  });

  it("vacates primary counter spot when a real pickup_handover event claims the counter", () => {
    const h = buildTestHarness();
    // Seeded buyer starts at spot_counter_1 (x=2.38, z=-7.22)
    const buyer = h.pooledCustomers[1];
    expect(buyer.group.position.x).toBeCloseTo(2.38, 2);

    h.crowd.setPickupCounterBusy(true);
    for (let i = 0; i < 60; i++) {
      h.traffic.update(0.05);
      h.crowd.update(0.05);
    }
    // Buyer should have received their bag and moved away from spot_counter_1
    expect(buyer.bag.visible).toBe(true);
    expect(Math.hypot(buyer.group.position.x - 2.38, buyer.group.position.z - -7.22)).toBeGreaterThan(0.5);
  });

  it("clears interior shoppers and parked vehicles gracefully when shop is marked closed", () => {
    const h = buildTestHarness();
    h.crowd.setShopClosed(true);

    // Run 70s of simulated time so seated/browsing shoppers exit and drive/ride away
    for (let i = 0; i < 1400; i++) {
      h.traffic.update(0.05);
      h.crowd.update(0.05);
    }

    expect(h.crowd.getActiveCounts().inside).toBe(0);
    expect(h.traffic.getBayOccupancy()).toEqual({ carBays: 0, motoBays: 0 });
  });

  it("drives car turn signals, white reverse lamps, and kapcai basket helmet placement realistically", () => {
    const h = buildTestHarness();
    // Seeded parked kapcai should store rider's helmet in the front basket while rider shops inside
    expect(h.motoRigs[0].basketHelmet.visible).toBe(true);

    let sawCarReverseAndHazard = false;
    let sawCarLeftTurnSignal = false;
    let sawMotoHelmetRemovedOnMount = false;
    let sawMotoExitSignal = false;

    for (let step = 0; step < 2200; step++) {
      h.traffic.update(0.05);
      h.crowd.update(0.05);

      for (const car of h.carRigs) {
        if (car.lightLog.reverse && car.lightLog.signal === "hazard") sawCarReverseAndHazard = true;
        if (car.lightLog.signal === "left") sawCarLeftTurnSignal = true;
      }
      if (h.motoRigs[0].riderGroup.visible && !h.motoRigs[0].basketHelmet.visible) {
        sawMotoHelmetRemovedOnMount = true;
      }
      if (h.motoRigs[0].lightLog.signal === "left") {
        sawMotoExitSignal = true;
      }
    }

    expect(sawCarReverseAndHazard).toBe(true);
    expect(sawCarLeftTurnSignal).toBe(true);
    expect(sawMotoHelmetRemovedOnMount).toBe(true);
    expect(sawMotoExitSignal).toBe(true);
  });

  it("opens umbrellas for rain-exposed outdoor customers and folds them indoors or when rain stops", () => {
    const h = buildTestHarness();
    h.crowd.setRaining(true);

    let sawOutdoorUmbrellaOpen = false;
    let sawIndoorUmbrellaFolded = false;

    for (let i = 0; i < 600; i++) {
      h.traffic.update(0.05);
      h.crowd.update(0.05);

      for (const c of h.pooledCustomers) {
        if (!c.group.visible || !c.umbrella) continue;
        const exposed = c.group.position.z > 2.45 || Math.abs(c.group.position.x) > 6.3;
        if (exposed && c.umbrella.visible) sawOutdoorUmbrellaOpen = true;
        if (c.group.position.z < -1.0 && Math.abs(c.group.position.x) < 5.5 && !c.umbrella.visible) {
          sawIndoorUmbrellaFolded = true;
        }
      }
    }

    expect(sawOutdoorUmbrellaOpen).toBe(true);
    expect(sawIndoorUmbrellaFolded).toBe(true);

    // Turning rain off immediately folds all umbrellas
    h.crowd.setRaining(false);
    for (const c of h.pooledCustomers) {
      expect(c.umbrella?.visible).toBe(false);
    }
  });

  it("supports Rush Hour crowd mode, paired couples, floating emotes, door proximity, and Follow Cam handoff", () => {
    const h = buildTestHarness();
    h.crowd.setCrowdMode("busy");

    // Seeded kapcai knows its owner right away for Follow Cam handoff
    const motoInfo = h.traffic.getVehicleFollowInfo("moto", 0);
    expect(motoInfo?.visible).toBe(true);
    expect(motoInfo?.ownerCustomerId).not.toBeNull();

    let sawDoorApproach = false;
    let sawPairActive = false;
    let sawCustomerBoardHandoff = false;

    for (let i = 0; i < 2000; i++) {
      h.traffic.update(0.05);
      h.crowd.update(0.05);

      if (h.crowd.getClosestDoorDistance() < 1.8) sawDoorApproach = true;
      if (h.crowd.getActiveCounts().pairs > 0) sawPairActive = true;

      // Customer #1 (index 1) was seeded with Bay 8 car — once boarded, follow info exposes boardedVehicle
      const f1 = h.crowd.getCustomerFollowInfo(1);
      if (f1 && !f1.visible && f1.boardedVehicle?.kind === "car") {
        sawCustomerBoardHandoff = true;
      }
    }

    expect(sawDoorApproach).toBe(true);
    expect(sawPairActive).toBe(true);
    expect(sawCustomerBoardHandoff).toBe(true);
    expect(h.emoteCalls.length).toBeGreaterThan(0);

    // Disabling emotes hides all emote sprites immediately
    h.crowd.setEmotesEnabled(false);
    for (const c of h.pooledCustomers) {
      expect(c.emote?.sprite.visible).toBe(false);
    }
  });
});
