import type * as THREE_NS from "three";

const PI = Math.PI;

export type Point2D = { x: number; z: number };

export type CarParkingBay = {
  id: string;
  bayIndex: number;
  x: number;
  z: number;
  ry: number;
  doorX: number;
  doorZ: number;
  walkwayX: number;
  walkwayZ: number;
};

export type MotoParkingBay = {
  id: string;
  x: number;
  z: number;
  ry: number;
  dismountX: number;
  dismountZ: number;
  walkwayX: number;
  walkwayZ: number;
};

export type CrowdDensityMode = "quiet" | "normal" | "busy";
export type VehicleSignalMode = "none" | "left" | "right" | "hazard";
export type VehicleLightExt = {
  signal?: VehicleSignalMode;
  reverse?: boolean;
  blinkOn?: boolean;
};

export type CarRig = {
  frontWheels: THREE_NS.Group[];
  rearWheels: THREE_NS.Group[];
  wheelRadius: number;
  setLights: (on: boolean, brake?: boolean, night?: boolean, ext?: VehicleLightExt) => void;
};

export type MotoRig = {
  body: THREE_NS.Group;
  steerPivot: THREE_NS.Group | null;
  frontWheel: THREE_NS.Group;
  rearWheel: THREE_NS.Group;
  wheelRadius: number;
  kickstand: THREE_NS.Object3D | null;
  basketHelmet?: THREE_NS.Object3D | null;
  setLights: (on: boolean, night?: boolean, ext?: VehicleLightExt) => void;
};

export type PooledCustomerCar = {
  id: number;
  group: THREE_NS.Group;
  style: string;
  color: string;
  plate?: string;
};

export type PooledCustomerMoto = {
  id: number;
  group: THREE_NS.Group;
  riderGroup: THREE_NS.Group;
  presetIndex: number;
  color: string;
};

export type VehicleFollowInfo = {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  label: string;
  state: VehicleLifecycleState;
  ownerCustomerId: number | null;
};

export type PooledRoadVehicle = {
  id: number;
  kind: "car" | "moto";
  group: THREE_NS.Group;
  lane: "east" | "west";
  speed: number;
};

export type VehicleLifecycleState =
  | "available"
  | "driving_in"
  | "parking_in"
  | "parked_waiting_exit"
  | "parked_owner_shopping"
  | "parked_waiting_owner"
  | "starting_engine"
  | "reversing_out"
  | "shift_pause"
  | "pulling_out"
  | "driving_out";

type CubicCurve = [Point2D, Point2D, Point2D, Point2D];

/** Evaluates a 2D cubic Bezier curve and its first derivative at parameter t in [0, 1]. */
export function evalCubic2D(c: CubicCurve, t: number): { x: number; z: number; dx: number; dz: number } {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  const [p0, p1, p2, p3] = c;
  const x = u2 * u * p0.x + 3 * u2 * t * p1.x + 3 * u * t2 * p2.x + t2 * t * p3.x;
  const z = u2 * u * p0.z + 3 * u2 * t * p1.z + 3 * u * t2 * p2.z + t2 * t * p3.z;
  const dx = 3 * u2 * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t2 * (p3.x - p2.x);
  const dz = 3 * u2 * (p1.z - p0.z) + 6 * u * t * (p2.z - p1.z) + 3 * t2 * (p3.z - p2.z);
  return { x, z, dx, dz };
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > PI) out -= PI * 2;
  while (out < -PI) out += PI * 2;
  return out;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Malaysian Left-Hand Traffic (LHT) main road lanes in front of Ayasha Blooms
const LANE_CAR_EAST_Z = 12.1; // +X (closer to shop)
const LANE_CAR_WEST_Z = 15.7; // -X (farther side)
const LANE_MOTO_EAST_Z = 11.25; // +X kerbside
const LANE_MOTO_WEST_Z = 16.45; // -X kerbside
const ROAD_MIN_X = -68;
const ROAD_MAX_X = 68;

type ActiveCar = {
  pool: PooledCustomerCar;
  state: VehicleLifecycleState;
  bay: CarParkingBay | null;
  customerId: number | null;
  curve: CubicCurve | null;
  curveT: number;
  curveDuration: number;
  timer: number;
  speed: number;
  steer: number;
  prevX: number;
  prevZ: number;
  prevYaw: number;
};

type ActiveMoto = {
  pool: PooledCustomerMoto;
  state: VehicleLifecycleState;
  bay: MotoParkingBay | null;
  customerId: number | null;
  curve: CubicCurve | null;
  curveT: number;
  curveDuration: number;
  timer: number;
  speed: number;
  steer: number;
  lean: number;
  prevX: number;
  prevZ: number;
  prevYaw: number;
};

type ActiveRoadVehicle = {
  pool: PooledRoadVehicle;
  x: number;
  z: number;
  currentSpeed: number;
  active: boolean;
  cooldown: number;
};

export type VehicleArrivalNotice =
  | {
      kind: "car";
      vehicleId: number;
      bay: CarParkingBay;
    }
  | {
      kind: "moto";
      vehicleId: number;
      presetIndex: number;
      bay: MotoParkingBay;
    };

export type TrafficCallbacks = {
  onVehicleParked?: (notice: VehicleArrivalNotice) => number | null;
};

function spinCarWheels(group: THREE_NS.Group, distSigned: number, steerAngle: number) {
  const rig = group.userData.car as CarRig | undefined;
  if (!rig) return;
  const dTheta = distSigned / (rig.wheelRadius || 0.32);
  for (const fw of rig.frontWheels) {
    const baseRy = (fw.userData.baseRy as number) ?? 0;
    const sign = (fw.userData.spinSign as number) ?? 1;
    fw.rotation.y = baseRy + steerAngle;
    const spin = fw.userData.spin as THREE_NS.Group | undefined;
    if (spin) spin.rotation.x += dTheta * sign;
  }
  for (const rw of rig.rearWheels) {
    const sign = (rw.userData.spinSign as number) ?? 1;
    const spin = rw.userData.spin as THREE_NS.Group | undefined;
    if (spin) spin.rotation.x += dTheta * sign;
  }
}

function setCarLights(group: THREE_NS.Group, on: boolean, brake: boolean, night: boolean, ext?: VehicleLightExt) {
  const rig = group.userData.car as CarRig | undefined;
  rig?.setLights(on, brake, night, ext);
}

function updateMotoRig(
  group: THREE_NS.Group,
  distSigned: number,
  steerAngle: number,
  targetLean: number,
  kickstandDown: boolean,
  dt: number,
) {
  const rig = group.userData.moto as MotoRig | undefined;
  if (!rig) return;
  const dTheta = distSigned / (rig.wheelRadius || 0.285);
  const fSpin = rig.frontWheel.userData.spin as THREE_NS.Group | undefined;
  const rSpin = rig.rearWheel.userData.spin as THREE_NS.Group | undefined;
  if (fSpin) fSpin.rotation.x += dTheta;
  if (rSpin) rSpin.rotation.x += dTheta;
  if (rig.steerPivot) {
    rig.steerPivot.rotation.y += (steerAngle - rig.steerPivot.rotation.y) * Math.min(1, dt * 10);
  }
  rig.body.rotation.z += (-targetLean - rig.body.rotation.z) * Math.min(1, dt * 8);
  if (rig.kickstand) {
    rig.kickstand.visible = kickstandDown;
  }
}

function setMotoLights(group: THREE_NS.Group, on: boolean, night: boolean, ext?: VehicleLightExt) {
  const rig = group.userData.moto as MotoRig | undefined;
  rig?.setLights(on, night, ext);
}

function setMotoBasketHelmet(group: THREE_NS.Group, visible: boolean) {
  const rig = group.userData.moto as MotoRig | undefined;
  if (rig?.basketHelmet) rig.basketHelmet.visible = visible;
}

/**
 * Manages all living exterior vehicle movement:
 * - Customer cars arriving from Malaysian LHT main road, curving nose-in to bays 5-9,
 *   waiting for their owner, then reversing smoothly out & driving away.
 * - Customer kapcai motorcycles riding in onto the front-right paving apron, leaning on
 *   kickstand while owner shops, then riding back out onto the main road.
 * - Ambient passing cars & kapcai along both main road lanes with polite yielding.
 */
export class ShopTrafficController {
  private carBays: CarParkingBay[];
  private motoBays: MotoParkingBay[];
  private cars: ActiveCar[];
  private motos: ActiveMoto[];
  private roadVehicles: ActiveRoadVehicle[];
  private callbacks: TrafficCallbacks;

  private occupiedCarBays = new Set<string>();
  private occupiedMotoBays = new Set<string>();
  private shopClosed = false;
  private isNight = false;
  private ecoMode = false;
  private raining = false;
  private crowdMode: CrowdDensityMode = "normal";
  private elapsed = 0;
  private rngState = 20261202;

  constructor(
    opts: {
      carBays: CarParkingBay[];
      motoBays: MotoParkingBay[];
      customerCars: PooledCustomerCar[];
      customerMotos: PooledCustomerMoto[];
      roadVehicles: PooledRoadVehicle[];
    },
    callbacks: TrafficCallbacks = {},
  ) {
    this.carBays = opts.carBays;
    this.motoBays = opts.motoBays;
    this.callbacks = callbacks;

    this.cars = opts.customerCars.map((pool) => {
      pool.group.visible = false;
      return {
        pool,
        state: "available",
        bay: null,
        customerId: null,
        curve: null,
        curveT: 0,
        curveDuration: 3.4,
        timer: 0,
        speed: 0,
        steer: 0,
        prevX: ROAD_MIN_X,
        prevZ: LANE_CAR_EAST_Z,
        prevYaw: PI / 2,
      };
    });

    this.motos = opts.customerMotos.map((pool) => {
      pool.group.visible = false;
      pool.riderGroup.visible = false;
      return {
        pool,
        state: "available",
        bay: null,
        customerId: null,
        curve: null,
        curveT: 0,
        curveDuration: 2.6,
        timer: 0,
        speed: 0,
        steer: 0,
        lean: 0,
        prevX: ROAD_MIN_X,
        prevZ: LANE_MOTO_EAST_Z,
        prevYaw: PI / 2,
      };
    });

    this.roadVehicles = opts.roadVehicles.map((pool, i) => {
      const z =
        pool.kind === "car"
          ? pool.lane === "east"
            ? LANE_CAR_EAST_Z
            : LANE_CAR_WEST_Z
          : pool.lane === "east"
            ? LANE_MOTO_EAST_Z
            : LANE_MOTO_WEST_Z;
      const startX = pool.lane === "east" ? -34 + i * 19 : 32 - i * 17;
      pool.group.position.set(startX, 0, z);
      pool.group.rotation.y = pool.lane === "east" ? PI / 2 : -PI / 2;
      pool.group.visible = true;
      return {
        pool,
        x: startX,
        z,
        currentSpeed: pool.speed,
        active: true,
        cooldown: 0,
      };
    });
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  setShopClosed(closed: boolean) {
    this.shopClosed = closed;
  }

  setNightMode(isNight: boolean) {
    this.isNight = isNight;
  }

  setEcoMode(eco: boolean) {
    this.ecoMode = eco;
  }

  setRaining(raining: boolean) {
    this.raining = raining;
  }

  setCrowdMode(mode: CrowdDensityMode) {
    this.crowdMode = mode;
  }

  private get blinkOn(): boolean {
    return Math.floor(this.elapsed * 2.7) % 2 === 0;
  }

  private get lightsNightOrRain(): boolean {
    return this.isNight || this.raining;
  }

  /** Pre-parks one car in a free bay at scene startup so the shop immediately has owners ready to depart. */
  seedParkedCar(bayIndexPreference: number, customerId: number): { vehicleId: number; bay: CarParkingBay } | null {
    const car = this.cars.find((c) => c.state === "available");
    const bay =
      this.carBays.find((b) => b.bayIndex === bayIndexPreference && !this.occupiedCarBays.has(b.id)) ??
      this.carBays.find((b) => !this.occupiedCarBays.has(b.id));
    if (!car || !bay) return null;

    this.occupiedCarBays.add(bay.id);
    car.state = "parked_owner_shopping";
    car.bay = bay;
    car.customerId = customerId;
    car.pool.group.position.set(bay.x, 0, bay.z);
    car.pool.group.rotation.y = bay.ry;
    car.pool.group.visible = true;
    setCarLights(car.pool.group, false, false, this.isNight);
    return { vehicleId: car.pool.id, bay };
  }

  /** Pre-parks one kapcai motorcycle at scene startup with its owner already inside the shop. */
  seedParkedMoto(bayIdx: number, customerId: number): { vehicleId: number; presetIndex: number; bay: MotoParkingBay } | null {
    const moto = this.motos.find((m) => m.state === "available");
    const bay =
      (this.motoBays[bayIdx] && !this.occupiedMotoBays.has(this.motoBays[bayIdx].id) ? this.motoBays[bayIdx] : null) ??
      this.motoBays.find((b) => !this.occupiedMotoBays.has(b.id));
    if (!moto || !bay) return null;

    this.occupiedMotoBays.add(bay.id);
    moto.state = "parked_owner_shopping";
    moto.bay = bay;
    moto.customerId = customerId;
    moto.lean = 0.13;
    moto.pool.group.position.set(bay.x, 0.015, bay.z);
    moto.pool.group.rotation.y = bay.ry;
    moto.pool.group.visible = true;
    moto.pool.riderGroup.visible = false;
    setMotoBasketHelmet(moto.pool.group, true);
    updateMotoRig(moto.pool.group, 0, 0.2, 0.13, true, 1);
    setMotoLights(moto.pool.group, false, this.isNight);
    return { vehicleId: moto.pool.id, presetIndex: moto.pool.presetIndex, bay };
  }

  setParkedMotoOwner(vehicleId: number, customerId: number) {
    const moto = this.motos.find((m) => m.pool.id === vehicleId);
    if (moto) moto.customerId = customerId;
  }

  /** Dispatches an available customer car from the main road into an open front parking bay. */
  dispatchCarArrival(): boolean {
    if (this.shopClosed) return false;
    const car = this.cars.find((c) => c.state === "available");
    const freeBays = this.carBays.filter((b) => !this.occupiedCarBays.has(b.id));
    if (!car || freeBays.length === 0) return false;

    // Avoid spawning two arriving cars right on top of each other on the eastbound lane
    if (this.cars.some((c) => c.state === "driving_in" && c.pool.group.position.x < -22)) return false;

    const bay = freeBays[Math.floor(this.rand() * freeBays.length)];
    this.occupiedCarBays.add(bay.id);
    car.bay = bay;
    car.customerId = null;
    car.state = "driving_in";
    car.speed = 6.2 + this.rand() * 1.1;
    car.steer = 0;
    car.prevX = ROAD_MIN_X;
    car.prevZ = LANE_CAR_EAST_Z;
    car.prevYaw = PI / 2;
    car.pool.group.position.set(ROAD_MIN_X, 0, LANE_CAR_EAST_Z);
    car.pool.group.rotation.y = PI / 2;
    car.pool.group.visible = true;
    setCarLights(car.pool.group, true, false, this.isNight);
    return true;
  }

  /** Dispatches an available customer kapcai from the kerbside lane onto the front-right apron. */
  dispatchMotoArrival(): boolean {
    if (this.shopClosed) return false;
    const moto = this.motos.find((m) => m.state === "available");
    const freeBays = this.motoBays.filter((b) => !this.occupiedMotoBays.has(b.id));
    if (!moto || freeBays.length === 0) return false;

    if (this.motos.some((m) => m.state === "driving_in" && m.pool.group.position.x < -18)) return false;

    const bay = freeBays[Math.floor(this.rand() * freeBays.length)];
    this.occupiedMotoBays.add(bay.id);
    moto.bay = bay;
    moto.customerId = null;
    moto.state = "driving_in";
    moto.speed = 6.8 + this.rand() * 1.2;
    moto.steer = 0;
    moto.lean = 0;
    moto.prevX = ROAD_MIN_X + 2;
    moto.prevZ = LANE_MOTO_EAST_Z;
    moto.prevYaw = PI / 2;
    moto.pool.group.position.set(ROAD_MIN_X + 2, 0.015, LANE_MOTO_EAST_Z);
    moto.pool.group.rotation.y = PI / 2;
    moto.pool.group.visible = true;
    moto.pool.riderGroup.visible = true;
    setMotoBasketHelmet(moto.pool.group, false);
    updateMotoRig(moto.pool.group, 0, 0, 0, false, 1);
    setMotoLights(moto.pool.group, true, this.isNight);
    return true;
  }

  /** Called by CustomerCrowdController once a car owner (and any partner) has walked back and boarded. */
  notifyCarOwnerBoarded(vehicleId: number) {
    const car = this.cars.find((c) => c.pool.id === vehicleId);
    if (!car || !car.bay) return;
    car.state = "starting_engine";
    car.timer = 0.75;
    car.customerId = null;
    setCarLights(car.pool.group, true, true, this.isNight, { signal: "hazard", blinkOn: this.blinkOn });
  }

  /** Called by CustomerCrowdController once a kapcai rider has walked back to their parked bike and hopped on. */
  notifyMotoOwnerBoarded(vehicleId: number) {
    const moto = this.motos.find((m) => m.pool.id === vehicleId);
    if (!moto || !moto.bay) return;
    moto.state = "starting_engine";
    moto.timer = 0.65;
    moto.customerId = null;
    moto.pool.riderGroup.visible = true;
    setMotoBasketHelmet(moto.pool.group, false);
    setMotoLights(moto.pool.group, true, this.isNight);
  }

  /** Returns live tracking data for Entity Follow Cam (including ownerCustomerId for car/moto → customer handoff). */
  getVehicleFollowInfo(kind: "car" | "moto", vehicleId: number): VehicleFollowInfo | null {
    if (kind === "car") {
      const car = this.cars.find((c) => c.pool.id === vehicleId);
      if (!car) return null;
      const g = car.pool.group;
      return {
        visible: g.visible && car.state !== "available",
        x: g.position.x,
        y: 1.05,
        z: g.position.z,
        yaw: g.rotation.y,
        label: car.pool.plate ? `Car · ${car.pool.plate}` : `Car #${car.pool.id + 1}`,
        state: car.state,
        ownerCustomerId: car.customerId,
      };
    }
    const moto = this.motos.find((m) => m.pool.id === vehicleId);
    if (!moto) return null;
    const g = moto.pool.group;
    return {
      visible: g.visible && moto.state !== "available",
      x: g.position.x,
      y: 0.95,
      z: g.position.z,
      yaw: g.rotation.y,
      label: `Kapcai #${moto.pool.id + 1}`,
      state: moto.state,
      ownerCustomerId: moto.customerId,
    };
  }

  getActiveParkedCarCount(): number {
    return this.cars.filter((c) => c.state !== "available").length;
  }

  getActiveParkedMotoCount(): number {
    return this.motos.filter((m) => m.state !== "available").length;
  }

  getBayOccupancy(): { carBays: number; motoBays: number } {
    return { carBays: this.occupiedCarBays.size, motoBays: this.occupiedMotoBays.size };
  }

  /** Checks whether any eastbound vehicle is blocking the given x-interval on the near lane. */
  private isNearLaneBusy(minX: number, maxX: number, ignoreCarId?: number, ignoreMotoId?: number): boolean {
    for (const rv of this.roadVehicles) {
      if (!rv.active || rv.pool.lane !== "east") continue;
      if (rv.x >= minX && rv.x <= maxX) return true;
    }
    for (const c of this.cars) {
      if (c.pool.id === ignoreCarId) continue;
      if (c.state === "driving_in" || c.state === "driving_out" || c.state === "parking_in" || c.state === "reversing_out" || c.state === "shift_pause") {
        const cx = c.pool.group.position.x;
        const cz = c.pool.group.position.z;
        if (cz > 9.4 && cx >= minX && cx <= maxX) return true;
      }
    }
    for (const m of this.motos) {
      if (m.pool.id === ignoreMotoId) continue;
      if (
        m.state === "driving_in" ||
        m.state === "driving_out" ||
        m.state === "parking_in" ||
        m.state === "reversing_out" ||
        m.state === "pulling_out"
      ) {
        const mx = m.pool.group.position.x;
        const mz = m.pool.group.position.z;
        if (mz > 9.2 && mx >= minX && mx <= maxX) return true;
      }
    }
    return false;
  }

  /** Checks if any customer vehicle is currently maneuvering into/out of the eastbound near lane ahead of x. */
  private eastLaneObstacleAhead(x: number, selfId?: number): number | null {
    let closest: number | null = null;
    const consider = (ox: number) => {
      const gap = ox - x;
      if (gap > 0.5 && gap < 14 && (closest === null || gap < closest)) {
        closest = gap;
      }
    };
    for (const c of this.cars) {
      if (c.state === "reversing_out" || c.state === "shift_pause" || c.state === "parking_in" || c.state === "driving_out" || c.state === "driving_in") {
        if (c.pool.group.position.z > 9.2) consider(c.pool.group.position.x);
      }
    }
    for (const m of this.motos) {
      if (
        m.state === "reversing_out" ||
        m.state === "pulling_out" ||
        m.state === "parking_in" ||
        m.state === "driving_out" ||
        m.state === "driving_in"
      ) {
        if (m.pool.group.position.z > 9.2) consider(m.pool.group.position.x);
      }
    }
    for (const rv of this.roadVehicles) {
      if (!rv.active || rv.pool.id === selfId || rv.pool.lane !== "east") continue;
      consider(rv.x);
    }
    return closest;
  }

  private updateCustomerCar(car: ActiveCar, dt: number) {
    const g = car.pool.group;
    const blink = this.blinkOn;
    const beamNight = this.lightsNightOrRain;
    const rainMul = this.raining ? 0.88 : 1;

    switch (car.state) {
      case "available":
      case "parked_owner_shopping":
      case "parked_waiting_owner":
        return;

      case "driving_in": {
        if (!car.bay) return;
        const turnX = car.bay.x - 4.4;
        const distLeft = turnX - g.position.x;
        // Decelerate naturally approaching turn-in point, and yield to any eastbound obstacle ahead
        const obstacleGap = this.eastLaneObstacleAhead(g.position.x);
        const yieldCap = obstacleGap !== null ? Math.max(0, (obstacleGap - 5.2) * 1.1) : 99;
        const approachCap = distLeft < 9 ? Math.max(2.2, (distLeft / 9) * 6.0) : 6.8;
        const targetSpeed = Math.min(car.speed * rainMul, approachCap, yieldCap);
        const step = targetSpeed * dt;
        g.position.x += step;
        g.position.z = LANE_CAR_EAST_Z;
        g.rotation.y = PI / 2;
        spinCarWheels(g, step, 0);
        setCarLights(g, true, targetSpeed < 3.4, beamNight, {
          signal: distLeft < 14 ? "left" : "none",
          blinkOn: blink,
        });

        if (g.position.x >= turnX) {
          // Smooth nose-in cubic Bezier aligned cleanly into the bay mouth!
          car.curve = [
            { x: turnX, z: LANE_CAR_EAST_Z },
            { x: car.bay.x - 0.55, z: LANE_CAR_EAST_Z },
            { x: car.bay.x, z: 10.65 },
            { x: car.bay.x, z: car.bay.z },
          ];
          car.curveT = 0;
          car.curveDuration = 3.2;
          car.prevX = g.position.x;
          car.prevZ = g.position.z;
          car.prevYaw = g.rotation.y;
          car.state = "parking_in";
        }
        return;
      }

      case "parking_in": {
        if (!car.curve || !car.bay) return;
        car.curveT = Math.min(1, car.curveT + dt / car.curveDuration);
        // Smooth ease-out curve parameter so car settles gently at wheel stop
        const eased = 1 - Math.pow(1 - car.curveT, 1.75);
        const pt = evalCubic2D(car.curve, eased);
        const dist = Math.hypot(pt.x - car.prevX, pt.z - car.prevZ);
        const yaw = Math.atan2(pt.dx, pt.dz);
        const dYaw = normalizeAngle(yaw - car.prevYaw);
        const targetSteer = car.curveT > 0.85 ? 0 : clamp((dYaw / Math.max(dist, 0.03)) * 1.35, -0.42, 0.42);
        car.steer += (targetSteer - car.steer) * Math.min(1, dt * 8);

        g.position.set(pt.x, 0, pt.z);
        g.rotation.y = yaw;
        spinCarWheels(g, dist, car.steer);
        setCarLights(g, true, car.curveT > 0.72, beamNight, {
          signal: car.curveT < 0.92 ? "left" : "none",
          blinkOn: blink,
        });

        car.prevX = pt.x;
        car.prevZ = pt.z;
        car.prevYaw = yaw;

        if (car.curveT >= 1) {
          g.position.set(car.bay.x, 0, car.bay.z);
          g.rotation.y = car.bay.ry;
          spinCarWheels(g, 0, 0);
          car.state = "parked_waiting_exit";
          car.timer = 0.65;
          setCarLights(g, true, true, beamNight);
        }
        return;
      }

      case "parked_waiting_exit": {
        car.timer -= dt;
        if (car.timer <= 0 && car.bay) {
          setCarLights(g, false, false, beamNight);
          const ownerId =
            this.callbacks.onVehicleParked?.({
              kind: "car",
              vehicleId: car.pool.id,
              bay: car.bay,
            }) ?? null;
          car.customerId = ownerId;
          if (ownerId !== null) {
            car.state = "parked_owner_shopping";
          } else {
            // If no customer available in pool right now, stay briefly then depart
            car.state = "starting_engine";
            car.timer = 4.0;
          }
        }
        return;
      }

      case "starting_engine": {
        car.timer -= dt;
        setCarLights(g, true, true, beamNight, { signal: "hazard", reverse: true, blinkOn: blink });
        if (car.timer <= 0 && car.bay) {
          // Polite yield: wait briefly if near lane is occupied right behind us
          const laneBlocked = this.isNearLaneBusy(car.bay.x - 13, car.bay.x + 5, car.pool.id);
          if (laneBlocked && car.timer > -4.5) return;

          // Reverse out straight first (clearing neighbor cars) then swing tail left so nose points +X!
          car.curve = [
            { x: car.bay.x, z: car.bay.z },
            { x: car.bay.x, z: 10.8 },
            { x: car.bay.x - 1.1, z: LANE_CAR_EAST_Z },
            { x: car.bay.x - 4.3, z: LANE_CAR_EAST_Z },
          ];
          car.curveT = 0;
          car.curveDuration = 3.4;
          car.prevX = g.position.x;
          car.prevZ = g.position.z;
          car.prevYaw = g.rotation.y;
          car.state = "reversing_out";
        }
        return;
      }

      case "reversing_out": {
        if (!car.curve) return;
        car.curveT = Math.min(1, car.curveT + dt / car.curveDuration);
        const eased = car.curveT < 0.5 ? 2 * car.curveT * car.curveT : 1 - Math.pow(-2 * car.curveT + 2, 2) / 2;
        const pt = evalCubic2D(car.curve, eased);
        const dist = Math.hypot(pt.x - car.prevX, pt.z - car.prevZ);
        // Reversing: car nose points OPPOSITE to motion tangent!
        const yaw = Math.atan2(-pt.dx, -pt.dz);
        const dYaw = normalizeAngle(yaw - car.prevYaw);
        const targetSteer = clamp((-dYaw / Math.max(dist, 0.03)) * 1.4, -0.44, 0.44);
        car.steer += (targetSteer - car.steer) * Math.min(1, dt * 8);

        g.position.set(pt.x, 0, pt.z);
        g.rotation.y = yaw;
        spinCarWheels(g, -dist, car.steer);
        setCarLights(g, true, car.curveT > 0.85, beamNight, { signal: "hazard", reverse: true, blinkOn: blink });

        car.prevX = pt.x;
        car.prevZ = pt.z;
        car.prevYaw = yaw;

        if (car.curveT >= 1) {
          g.rotation.y = PI / 2;
          car.state = "shift_pause";
          car.timer = 0.6;
          car.speed = 0;
          setCarLights(g, true, true, beamNight);
        }
        return;
      }

      case "shift_pause": {
        car.timer -= dt;
        car.steer += (0 - car.steer) * Math.min(1, dt * 10);
        spinCarWheels(g, 0, car.steer);
        setCarLights(g, true, true, beamNight);
        if (car.timer <= 0) {
          // Release bay as soon as car pulls forward off the bay zone
          if (car.bay) {
            this.occupiedCarBays.delete(car.bay.id);
            car.bay = null;
          }
          car.state = "driving_out";
          car.speed = 0.6;
          setCarLights(g, true, false, beamNight);
        }
        return;
      }

      case "driving_out": {
        const obstacleGap = this.eastLaneObstacleAhead(g.position.x);
        const yieldCap = obstacleGap !== null ? Math.max(0, (obstacleGap - 5.2) * 1.1) : 99;
        const target = Math.min(7.2 * rainMul, yieldCap);
        car.speed += (target - car.speed) * Math.min(1, dt * 2.2);
        const step = car.speed * dt;
        g.position.x += step;
        g.position.z = LANE_CAR_EAST_Z;
        g.rotation.y = PI / 2;
        spinCarWheels(g, step, 0);
        setCarLights(g, true, car.speed < 1.2, beamNight);

        if (g.position.x >= ROAD_MAX_X) {
          g.visible = false;
          car.state = "available";
          car.speed = 0;
        }
        return;
      }
    }
  }

  private updateCustomerMoto(moto: ActiveMoto, dt: number) {
    const g = moto.pool.group;
    const blink = this.blinkOn;
    const beamNight = this.lightsNightOrRain;
    const rainMul = this.raining ? 0.88 : 1;

    switch (moto.state) {
      case "available":
      case "parked_owner_shopping":
      case "parked_waiting_owner":
        return;

      case "driving_in": {
        if (!moto.bay) return;
        const turnX = moto.bay.x - 1.35;
        const distLeft = turnX - g.position.x;
        const obstacleGap = this.eastLaneObstacleAhead(g.position.x);
        const yieldCap = obstacleGap !== null ? Math.max(0, (obstacleGap - 4.2) * 1.2) : 99;
        const approachCap = distLeft < 8 ? Math.max(2.0, (distLeft / 8) * 6.2) : 7.0;
        const targetSpeed = Math.min(moto.speed * rainMul, approachCap, yieldCap);
        const step = targetSpeed * dt;

        g.position.x += step;
        g.position.z = LANE_MOTO_EAST_Z;
        g.rotation.y = PI / 2;
        updateMotoRig(g, step, 0, 0, false, dt);
        setMotoLights(g, true, beamNight, { signal: distLeft < 12 ? "left" : "none", blinkOn: blink });

        if (g.position.x >= turnX) {
          // Crisp kerbside left-turn staying clear of Car Bay 9 (x <= 4.3) before entering the open east apron gap
          moto.curve = [
            { x: turnX, z: LANE_MOTO_EAST_Z },
            { x: moto.bay.x + 0.15, z: LANE_MOTO_EAST_Z },
            { x: moto.bay.x, z: 9.5 },
            { x: moto.bay.x, z: moto.bay.z },
          ];
          moto.curveT = 0;
          moto.curveDuration = 2.6;
          moto.prevX = g.position.x;
          moto.prevZ = g.position.z;
          moto.prevYaw = g.rotation.y;
          moto.state = "parking_in";
        }
        return;
      }

      case "parking_in": {
        if (!moto.curve || !moto.bay) return;
        moto.curveT = Math.min(1, moto.curveT + dt / moto.curveDuration);
        const eased = 1 - Math.pow(1 - moto.curveT, 1.7);
        const pt = evalCubic2D(moto.curve, eased);
        const dist = Math.hypot(pt.x - moto.prevX, pt.z - moto.prevZ);
        const yaw = Math.atan2(pt.dx, pt.dz);
        const dYaw = normalizeAngle(yaw - moto.prevYaw);
        const yawRate = dYaw / Math.max(dt, 0.001);
        const steer = clamp((dYaw / Math.max(dist, 0.03)) * 0.9, -0.45, 0.45);
        const lean = moto.curveT > 0.8 ? 0.13 : clamp(-yawRate * 0.11, -0.17, 0.17);

        g.position.set(pt.x, 0.015, pt.z);
        g.rotation.y = yaw;
        updateMotoRig(g, dist, steer, lean, moto.curveT > 0.85, dt);
        setMotoLights(g, true, beamNight, { signal: moto.curveT < 0.88 ? "left" : "none", blinkOn: blink });

        moto.prevX = pt.x;
        moto.prevZ = pt.z;
        moto.prevYaw = yaw;

        if (moto.curveT >= 1) {
          g.position.set(moto.bay.x, 0.015, moto.bay.z);
          g.rotation.y = moto.bay.ry;
          updateMotoRig(g, 0, 0.2, 0.13, true, dt);
          moto.state = "parked_waiting_exit";
          moto.timer = 0.55;
        }
        return;
      }

      case "parked_waiting_exit": {
        moto.timer -= dt;
        updateMotoRig(g, 0, 0.2, 0.13, true, dt);
        if (moto.timer <= 0 && moto.bay) {
          setMotoLights(g, false, beamNight);
          moto.pool.riderGroup.visible = false;
          const ownerId =
            this.callbacks.onVehicleParked?.({
              kind: "moto",
              vehicleId: moto.pool.id,
              presetIndex: moto.pool.presetIndex,
              bay: moto.bay,
            }) ?? null;
          moto.customerId = ownerId;
          if (ownerId !== null) {
            setMotoBasketHelmet(g, true);
            moto.state = "parked_owner_shopping";
          } else {
            moto.pool.riderGroup.visible = true;
            setMotoBasketHelmet(g, false);
            moto.state = "starting_engine";
            moto.timer = 3.0;
          }
        }
        return;
      }

      case "starting_engine": {
        moto.timer -= dt;
        moto.pool.riderGroup.visible = true;
        setMotoBasketHelmet(g, false);
        // Bike stands upright off kickstand as rider mounts and starts engine
        updateMotoRig(g, 0, 0, 0, false, dt);
        setMotoLights(g, true, beamNight, { signal: "left", blinkOn: blink });
        if (moto.timer <= 0 && moto.bay) {
          const laneBlocked = this.isNearLaneBusy(moto.bay.x - 10, moto.bay.x + 5, undefined, moto.pool.id);
          if (laneBlocked && moto.timer > -4.0) return;

          // Phase 1: Gradual duck-walk reverse clear of adjacent parked bikes, then smooth pivot toward road
          moto.curveT = 0;
          moto.curveDuration = 1.85;
          moto.prevX = moto.bay.x;
          moto.prevZ = moto.bay.z;
          moto.prevYaw = moto.bay.ry;
          moto.state = "reversing_out";
        }
        return;
      }

      case "reversing_out": {
        if (!moto.bay) return;
        moto.curveT = Math.min(1, moto.curveT + dt / moto.curveDuration);
        const targetExitYaw = Math.atan2(0.35, 1.65); // ~0.209 rad, matches pulling_out Bezier tangent at t=0
        const backU = clamp(moto.curveT / 0.78, 0, 1);
        const backEase = backU * backU * (3 - 2 * backU);
        const z = moto.bay.z + (6.65 - moto.bay.z) * backEase;
        const turnU = clamp((moto.curveT - 0.28) / 0.72, 0, 1);
        const turnEase = turnU * turnU * (3 - 2 * turnU);
        // Rotate clockwise from PI through +PI/2 down to targetExitYaw (~0.21 rad)
        const yaw = moto.bay.ry + (targetExitYaw - moto.bay.ry) * turnEase;
        const distBack = Math.abs(z - moto.prevZ);
        const steer = turnU > 0 ? 0.32 * Math.sin(turnU * PI) : 0;

        g.position.set(moto.bay.x, 0.015, z);
        g.rotation.y = yaw;
        updateMotoRig(g, -distBack, steer, 0, false, dt);
        setMotoLights(g, true, beamNight, { signal: "left", blinkOn: blink });

        moto.prevX = moto.bay.x;
        moto.prevZ = z;
        moto.prevYaw = yaw;

        if (moto.curveT >= 1) {
          // Phase 2: Smooth forward pull-out arc down open east apron gap onto eastbound kerb lane
          moto.curve = [
            { x: moto.bay.x, z: 6.65 },
            { x: moto.bay.x + 0.35, z: 8.2 },
            { x: moto.bay.x + 1.1, z: LANE_MOTO_EAST_Z },
            { x: moto.bay.x + 4.2, z: LANE_MOTO_EAST_Z },
          ];
          moto.curveT = 0;
          moto.curveDuration = 2.0;
          moto.state = "pulling_out";
        }
        return;
      }

      case "pulling_out": {
        if (!moto.curve) return;
        moto.curveT = Math.min(1, moto.curveT + dt / moto.curveDuration);
        const eased = moto.curveT < 0.5 ? 2 * moto.curveT * moto.curveT : 1 - Math.pow(-2 * moto.curveT + 2, 2) / 2;
        const pt = evalCubic2D(moto.curve, eased);
        const dist = Math.hypot(pt.x - moto.prevX, pt.z - moto.prevZ);
        const yaw = Math.atan2(pt.dx, pt.dz);
        const dYaw = normalizeAngle(yaw - moto.prevYaw);
        const yawRate = dYaw / Math.max(dt, 0.001);
        const steer = clamp((dYaw / Math.max(dist, 0.03)) * 0.85, -0.45, 0.45);
        const lean = clamp(-yawRate * 0.10, -0.16, 0.16);

        g.position.set(pt.x, 0.015, pt.z);
        g.rotation.y = yaw;
        updateMotoRig(g, dist, steer, lean, false, dt);
        setMotoLights(g, true, beamNight, { signal: moto.curveT < 0.75 ? "left" : "none", blinkOn: blink });

        moto.prevX = pt.x;
        moto.prevZ = pt.z;
        moto.prevYaw = yaw;

        if (moto.curveT >= 1) {
          if (moto.bay) {
            this.occupiedMotoBays.delete(moto.bay.id);
            moto.bay = null;
          }
          g.rotation.y = PI / 2;
          moto.speed = 3.2;
          moto.state = "driving_out";
        }
        return;
      }

      case "driving_out": {
        const obstacleGap = this.eastLaneObstacleAhead(g.position.x);
        const yieldCap = obstacleGap !== null ? Math.max(0, (obstacleGap - 4.0) * 1.2) : 99;
        const target = Math.min(8.4 * rainMul, yieldCap);
        moto.speed += (target - moto.speed) * Math.min(1, dt * 2.5);
        const step = moto.speed * dt;
        g.position.x += step;
        g.position.z = LANE_MOTO_EAST_Z;
        g.rotation.y = PI / 2;
        updateMotoRig(g, step, 0, 0, false, dt);
        setMotoLights(g, true, beamNight);

        if (g.position.x >= ROAD_MAX_X) {
          g.visible = false;
          moto.pool.riderGroup.visible = false;
          moto.state = "available";
          moto.speed = 0;
        }
        return;
      }
    }
  }

  private updateRoadTraffic(dt: number) {
    let activeRoadCars = 0;
    let activeRoadMotos = 0;
    const beamNight = this.lightsNightOrRain;
    const rainMul = this.raining ? 0.88 : 1;

    const maxRoadCars = this.ecoMode ? 1 : this.crowdMode === "quiet" ? 1 : this.crowdMode === "busy" ? 3 : this.isNight ? 2 : 3;
    const maxRoadMotos = this.ecoMode ? 1 : this.crowdMode === "quiet" ? 1 : 2;
    const respawnBase = this.crowdMode === "busy" ? 0.9 : this.crowdMode === "quiet" ? 5.5 : 2.0;

    for (const rv of this.roadVehicles) {
      if (rv.active) {
        if (rv.pool.kind === "car") activeRoadCars += 1;
        else activeRoadMotos += 1;
      }
    }

    for (const rv of this.roadVehicles) {
      if (!rv.active) {
        rv.cooldown -= dt;
        const underCap = rv.pool.kind === "car" ? activeRoadCars < maxRoadCars : activeRoadMotos < maxRoadMotos;
        if (rv.cooldown <= 0 && underCap) {
          const spawnX = rv.pool.lane === "east" ? ROAD_MIN_X : ROAD_MAX_X;
          // Ensure clean spacing at spawn edge
          const crowded = this.roadVehicles.some(
            (other) => other.active && other.pool.lane === rv.pool.lane && Math.abs(other.x - spawnX) < 12,
          );
          if (!crowded) {
            rv.x = spawnX;
            rv.currentSpeed = rv.pool.speed * rainMul;
            rv.active = true;
            rv.pool.group.position.set(rv.x, rv.pool.kind === "moto" ? 0.015 : 0, rv.z);
            rv.pool.group.rotation.y = rv.pool.lane === "east" ? PI / 2 : -PI / 2;
            rv.pool.group.visible = true;
            if (rv.pool.kind === "car") activeRoadCars += 1;
            else activeRoadMotos += 1;
          }
        }
        continue;
      }

      // Compute polite yielding target speed on eastbound near lane
      let targetSpeed = rv.pool.speed * rainMul;
      if (rv.pool.lane === "east") {
        const gap = this.eastLaneObstacleAhead(rv.x, rv.pool.id);
        if (gap !== null) {
          const safeDist = rv.pool.kind === "car" ? 5.6 : 4.2;
          targetSpeed = Math.min(targetSpeed, Math.max(0, (gap - safeDist) * 1.15));
        }
      } else {
        // Westbound spacing against other westbound traffic
        for (const other of this.roadVehicles) {
          if (!other.active || other.pool.id === rv.pool.id || other.pool.lane !== "west") continue;
          const gap = rv.x - other.x;
          if (gap > 0.5 && gap < 12) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (gap - 5.5) * 1.1));
          }
        }
      }

      rv.currentSpeed += (targetSpeed - rv.currentSpeed) * Math.min(1, dt * 3.5);
      const dir = rv.pool.lane === "east" ? 1 : -1;
      const step = rv.currentSpeed * dt;
      rv.x += dir * step;
      rv.pool.group.position.x = rv.x;

      if (rv.pool.kind === "car") {
        spinCarWheels(rv.pool.group, step, 0);
        setCarLights(rv.pool.group, beamNight || rv.currentSpeed < 2.5, rv.currentSpeed < 2.2, beamNight);
      } else {
        updateMotoRig(rv.pool.group, step, 0, 0, false, dt);
        setMotoLights(rv.pool.group, true, beamNight);
      }

      if ((dir > 0 && rv.x > ROAD_MAX_X) || (dir < 0 && rv.x < ROAD_MIN_X)) {
        rv.active = false;
        rv.pool.group.visible = false;
        rv.cooldown = respawnBase + this.rand() * (this.crowdMode === "busy" ? 1.8 : 4.5);
      }
    }
  }

  update(dt: number) {
    this.elapsed += dt;
    for (const car of this.cars) {
      this.updateCustomerCar(car, dt);
    }
    for (const moto of this.motos) {
      this.updateCustomerMoto(moto, dt);
    }
    this.updateRoadTraffic(dt);
  }
}
