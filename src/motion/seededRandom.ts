export interface SeededRandom {
  next(): number;
  integer(min: number, max: number): number;
  range(min: number, max: number): number;
}

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 1;
  return (Math.trunc(seed) >>> 0) || 1;
}

export function createSeededRandom(seed: number): SeededRandom {
  let state = normalizeSeed(seed);
  const next = () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    integer: (min, max) =>
      Math.floor(next() * (Math.max(min, max) - Math.min(min, max) + 1)) +
      Math.min(min, max),
    range: (min, max) => min + (max - min) * next(),
  };
}

export function rerollSeed(previous: number): number {
  let randomValue = 0;
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    randomValue = crypto.getRandomValues(new Uint32Array(1))[0];
  } else {
    randomValue = ((Date.now() ^ Math.trunc(performance.now() * 1000)) >>> 0);
  }
  let next = normalizeSeed(randomValue);
  if (next === normalizeSeed(previous)) {
    next = normalizeSeed(next + 1);
  }
  return next;
}
