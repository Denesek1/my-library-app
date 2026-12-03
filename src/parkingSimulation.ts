export interface Car {
  id: number;
  stayLeft: number;
  parkedSec: number;
  parkCost: number;
}

export interface Spot {
  id: number;
  car: Car | null;
}

export interface QueueCar {
  id: number;
  waited: number;
}

export interface Settings {
  spotCount: number;
  minStay: number;
  maxStay: number;
  costNewSpot: number;
  costPerSpotPerSec: number;
  ratePerSec: number;
  maxQueue: number;
  maxWait: number;
  normalDuration: number;
  normalInterval: number;
  peakDuration: number;
  peakInterval: number;
  peakEnabled: boolean;
  modelDuration: number;
}

export interface State {
  spots: Spot[];
  queue: QueueCar[];
  served: number;
  finished: number;
  rejectedEntry: number;
  leftAfterWait: number;
  income: number;
  accruedOnParking: number;
  totalOccupied: number;
  currentSecond: number;
  nextCarId: number;
  maxQueueLen: number;
  totalWaitForQueue: number;
  fromQueueCount: number;
  mode: "normal" | "peak";
  modeLeft: number;
  sinceArrival: number;
  finishedModel: boolean;
  leftInQueueAtEnd: number;
  leftOnParkingAtEnd: number;
}

export const DEFAULT_SETTINGS: Settings = {
  spotCount: 3,
  minStay: 5,
  maxStay: 10,
  costNewSpot: 100,
  costPerSpotPerSec: 20,
  ratePerSec: 40,
  maxQueue: 5,
  maxWait: 10,
  normalDuration: 60,
  normalInterval: 3,
  peakDuration: 30,
  peakInterval: 1,
  peakEnabled: true,
  modelDuration: 0,
};

export function createState(s: Settings): State {
  return {
    spots: Array.from({ length: s.spotCount }, (_, i) => ({ id: i + 1, car: null })),
    queue: [],
    served: 0,
    finished: 0,
    rejectedEntry: 0,
    leftAfterWait: 0,
    income: 0,
    accruedOnParking: 0,
    totalOccupied: 0,
    currentSecond: 0,
    nextCarId: 1,
    maxQueueLen: 0,
    totalWaitForQueue: 0,
    fromQueueCount: 0,
    mode: "normal",
    modeLeft: s.normalDuration,
    sinceArrival: 0,
    finishedModel: false,
    leftInQueueAtEnd: 0,
    leftOnParkingAtEnd: 0,
  };
}

function randomStay(s: Settings): number {
  return s.minStay + Math.floor(Math.random() * (s.maxStay - s.minStay + 1));
}

export function tick(prev: State, s: Settings): State {
  if (prev.finishedModel) return prev;

  const spots = prev.spots.map((sp) =>
    sp.car ? { ...sp, car: { ...sp.car } } : sp
  );
  const queue = prev.queue.map((c) => ({ ...c }));

  let income = prev.income;
  let finished = prev.finished;

  for (const sp of spots) {
    if (!sp.car) continue;
    sp.car.parkedSec++;
    sp.car.parkCost += s.ratePerSec;
    sp.car.stayLeft--;
    if (sp.car.stayLeft <= 0) {
      income += sp.car.parkCost;
      finished++;
      sp.car = null;
    }
  }

  let served = prev.served;
  let totalWaitForQueue = prev.totalWaitForQueue;
  let fromQueueCount = prev.fromQueueCount;

  for (const sp of spots) {
    if (sp.car) continue;
    if (queue.length === 0) break;
    const car = queue.shift()!;
    totalWaitForQueue += car.waited;
    fromQueueCount++;
    sp.car = {
      id: car.id,
      stayLeft: randomStay(s),
      parkedSec: 0,
      parkCost: 0,
    };
    served++;
  }

  let leftAfterWait = prev.leftAfterWait;
  const remaining: QueueCar[] = [];
  for (const c of queue) {
    c.waited++;
    if (c.waited >= s.maxWait) {
      leftAfterWait++;
    } else {
      remaining.push(c);
    }
  }
  queue.length = 0;
  queue.push(...remaining);

  let rejectedEntry = prev.rejectedEntry;
  let nextCarId = prev.nextCarId;
  let sinceArrival = prev.sinceArrival + 1;

  const interval = prev.mode === "peak" ? s.peakInterval : s.normalInterval;

  if (sinceArrival >= interval) {
    sinceArrival = 0;
    const freeSpot = spots.find((sp) => !sp.car);
    if (freeSpot) {
      freeSpot.car = {
        id: nextCarId++,
        stayLeft: randomStay(s),
        parkedSec: 0,
        parkCost: 0,
      };
      served++;
    } else if (s.maxQueue === 0) {
      rejectedEntry++;
    } else if (queue.length < s.maxQueue) {
      queue.push({ id: nextCarId++, waited: 0 });
    } else {
      rejectedEntry++;
    }
  }

  let mode = prev.mode;
  let modeLeft = prev.modeLeft - 1;

  if (s.peakEnabled) {
    if (modeLeft <= 0) {
      if (mode === "normal") {
        mode = "peak";
        modeLeft = s.peakDuration;
      } else {
        mode = "normal";
        modeLeft = s.normalDuration;
      }
    }
  } else {
    mode = "normal";
    modeLeft = s.normalDuration;
  }

  let accruedOnParking = 0;
  const occupied = spots.filter((sp) => sp.car).length;
  for (const sp of spots) {
    if (sp.car) accruedOnParking += sp.car.parkCost;
  }

  const currentSecond = prev.currentSecond + 1;
  const finishedModel = s.modelDuration > 0 && currentSecond >= s.modelDuration;

  return {
    spots,
    queue,
    served,
    finished,
    rejectedEntry,
    leftAfterWait,
    income,
    accruedOnParking,
    totalOccupied: prev.totalOccupied + occupied,
    currentSecond,
    nextCarId,
    maxQueueLen: Math.max(prev.maxQueueLen, queue.length),
    totalWaitForQueue,
    fromQueueCount,
    mode,
    modeLeft,
    sinceArrival,
    finishedModel,
    leftInQueueAtEnd: finishedModel ? queue.length : prev.leftInQueueAtEnd,
    leftOnParkingAtEnd: finishedModel ? occupied : prev.leftOnParkingAtEnd,
  };
}

export function occupancyPercent(state: State): number {
  if (state.currentSecond === 0) return 0;
  return (state.totalOccupied / state.currentSecond / state.spots.length) * 100;
}

export function calculateFinance(state: State, s: Settings) {
  const costs =
    s.costNewSpot * s.spotCount +
    s.costPerSpotPerSec * s.spotCount * state.currentSecond;
  return {
    income: state.income,
    costs,
    profit: state.income - costs,
    accruedOnParking: state.accruedOnParking,
  };
}

export function avgWait(state: State): number {
  return state.fromQueueCount === 0
    ? 0
    : state.totalWaitForQueue / state.fromQueueCount;
}

export function forceMode(state: State, s: Settings, mode: "normal" | "peak"): State {
  return {
    ...state,
    mode,
    modeLeft: mode === "peak" ? s.peakDuration : s.normalDuration,
  };
}

export function newCar(prev:State, s:Settings){
  const spots = prev.spots.map((sp) =>
    sp.car ? { ...sp, car: { ...sp.car } } : sp
  );
  let rejectedEntry = prev.rejectedEntry;
  let nextCarId = prev.nextCarId;
  let served = prev.served;
  const queue = prev.queue;
  const freeSpot = spots.find((sp) => !sp.car);
    if (freeSpot) {
      freeSpot.car = {
        id: nextCarId++,
        stayLeft: randomStay(s),
        parkedSec: 0,
        parkCost: 0,
      };
      served++;
      return {queue, rejectedEntry}
    } else if (s.maxQueue === 0) {
      rejectedEntry++;
      return {queue, rejectedEntry}
    } else if (queue.length < s.maxQueue) {
      queue.push({ id: nextCarId++, waited: 0 });
      return {queue, rejectedEntry}
    } else {
      rejectedEntry++;
      return {queue, rejectedEntry}
    }
  }