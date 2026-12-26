import { CARDS, CARDS_BY_RARITY } from './cards.js';
import { RELIC_IDS, RELICS } from './relics.js';
import { rand, randInt, shuffle } from './rng.js';

const NORMAL_WEIGHTS = [
  ['common', 60],
  ['uncommon', 30],
  ['rare', 10]
];
const ELITE_WEIGHTS = [
  ['common', 35],
  ['uncommon', 45],
  ['rare', 20]
];

function pickRarity(run, weights) {
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rand(run) * total;
  for (const [rarity, weight] of weights) {
    roll -= weight;
    if (roll < 0) return rarity;
  }
  return weights[0][0];
}

export function rollCardRewards(run, source = 'combat') {
  const weights = source === 'elite' ? ELITE_WEIGHTS : NORMAL_WEIGHTS;
  const picked = [];
  while (picked.length < 3) {
    let rarity = pickRarity(run, weights);
    let candidates = CARDS_BY_RARITY[rarity].filter((id) => !picked.includes(id));
    if (!candidates.length) {
      const all = [...CARDS_BY_RARITY.common, ...CARDS_BY_RARITY.uncommon, ...CARDS_BY_RARITY.rare]
        .filter((id) => !picked.includes(id));
      candidates = all;
    }
    if (!candidates.length) break;
    const id = candidates[Math.floor(rand(run) * candidates.length)];
    picked.push(id);
  }
  return picked;
}

export function acquireRelic(run, id) {
  if (!RELICS[id] || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'bone_charm') {
    run.maxHp += 8;
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
  return true;
}

export function rollRelic(run) {
  const unowned = RELIC_IDS.filter((id) => !run.relics.includes(id));
  if (!unowned.length) {
    run.gold += 25;
    run.stats.goldEarned += 25;
    return null;
  }
  const id = unowned[Math.floor(rand(run) * unowned.length)];
  acquireRelic(run, id);
  return id;
}

// Returns a pending reward object. Gold and an elite relic are granted
// immediately; the card pick stays pending until finishReward() is called.
export function generateReward(run, kind) {
  const gold = kind === 'elite' ? randInt(run, 24, 32) : randInt(run, 10, 16);
  run.gold += gold;
  run.stats.goldEarned += gold;
  const cards = rollCardRewards(run, kind);
  let relicId = null;
  if (kind === 'elite') relicId = rollRelic(run);
  const reward = {
    kind,
    gold,
    cards,
    relicId,
    relic: relicId ? RELICS[relicId] : null
  };
  run.pendingReward = reward;
  return reward;
}
