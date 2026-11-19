export interface Spot {
  id: number;
  status: "free" | "occupied";
  secondsLeft: number;
}

export interface State {
  spots: Spot[];
  served: number;
  rejected: number;
  totalOccupied: number;
  currentSecond: number;
}

export const BASE_SPOTS = 3;
export const COST_NEW_SPOT = 100;
export const COST_PER_SPOT_PER_SEC = 20;
export const INCOME_PER_CLIENT = 300;

export function createState(spotCount = BASE_SPOTS): State {
  return {
    spots: Array.from({ length: spotCount }, (_, i) => ({
      id: i + 1,
      status: "free",
      secondsLeft: 0,
    })),
    served: 0,
    rejected: 0,
    totalOccupied: 0,
    currentSecond: 0,
  };
}

export function tick(prev: State): State {
  const spots = prev.spots.map((s) => {
    if (s.status === "free") return s;
    const left = s.secondsLeft - 1;
    return left <= 0
      ? { ...s, status: "free" as const, secondsLeft: 0 }
      : { ...s, secondsLeft: left };
  });

  const freeIdx = spots.findIndex((s) => s.status === "free");
  let served = prev.served;
  let rejected = prev.rejected;

  if (freeIdx === -1) {
    rejected++;
  } else {
    const stay = 5 + Math.floor(Math.random() * 6);
    spots[freeIdx] = { ...spots[freeIdx], status: "occupied", secondsLeft: stay };
    served++;
  }

  const occupied = spots.filter((s) => s.status === "occupied").length;

  return {
    spots,
    served,
    rejected,
    totalOccupied: prev.totalOccupied + occupied,
    currentSecond: prev.currentSecond + 1,
  };
}

export function occupancyPercent(state: State): number {
  if (state.currentSecond === 0) return 0;
  return (state.totalOccupied / state.currentSecond / state.spots.length) * 100;
}

export function calculateFinance(state: State) {
  const income = state.served * INCOME_PER_CLIENT;
  const costs =
    (state.spots.length - BASE_SPOTS) * COST_NEW_SPOT +
    state.spots.length * COST_PER_SPOT_PER_SEC * state.currentSecond;
  return { income, costs, profit: income - costs };
}

export function estimateNeededSpots(state: State): number {
  if (state.currentSecond === 0) return BASE_SPOTS;
  const arrivals = state.served + state.rejected;
  const arrivalRate = arrivals / state.currentSecond;
  const needed = Math.ceil(arrivalRate * 7.5);
  return Math.max(BASE_SPOTS, needed);
}