// Deterministic RNG for CINDER CODEX.
// All simulation randomness flows through state.rngState (a uint32). The same
// seed and the same action script must produce byte-identical state snapshots.

export function seedToState(seed) {
  const text = String(seed ?? '0');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) || 0x6d2b79f5;
}

// Mulberry32, state lives in the object passed as `holder`.
export function rand(holder) {
  holder.rngState = (holder.rngState + 0x6d2b79f5) >>> 0;
  let t = holder.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(holder, min, max) {
  return min + Math.floor(rand(holder) * (max - min + 1));
}

export function pick(holder, list) {
  if (!list.length) return undefined;
  return list[Math.floor(rand(holder) * list.length)];
}

export function shuffle(holder, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(holder) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
