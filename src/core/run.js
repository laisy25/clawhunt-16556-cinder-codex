import { STARTER_DECK } from './cards.js';
import { startCombat } from './combat.js';
import { ENCOUNTERS } from './enemies.js';
import { rollRelic } from './rewards.js';
import { randInt, seedToState, shuffle } from './rng.js';

export const STARTING_HP = 70;
export const STARTING_RELIC = 'ember_quill';
export const MAP_ROW_COUNT = 7;
export const EXPERT_HP_SCALE = 1.15;
export const EXPERT_REST_HEAL = 0.25;
export const NORMAL_REST_HEAL = 0.3;

function nodeRow(types) {
  return types.map((type, col) => ({ type, col }));
}

export function generateMap(run) {
  const targetRows = [];
  targetRows.push(nodeRow(['combat', 'combat', 'combat']));
  const restOne = randInt(run, 0, 2);
  targetRows.push(nodeRow([0, 1, 2].map((c) => (c === restOne ? 'rest' : 'combat'))));
  const eliteOne = randInt(run, 0, 2);
  targetRows.push(nodeRow([0, 1, 2].map((c) => (c === eliteOne ? 'elite' : 'combat'))));
  targetRows.push(nodeRow(shuffle(run, ['combat', 'rest', 'treasure'])));
  const eliteTwo = randInt(run, 0, 2);
  targetRows.push(nodeRow([0, 1, 2].map((c) => (c === eliteTwo ? 'elite' : 'combat'))));
  const restTwo = randInt(run, 0, 2);
  targetRows.push(nodeRow([0, 1, 2].map((c) => (c === restTwo ? 'rest' : 'combat'))));
  targetRows.push([{ type: 'boss', col: 1 }]);

  const rows = targetRows.map((nodes, row) => ({
    row,
    nodes: nodes.map((node) => ({
      id: `r${row}c${node.col}`,
      row,
      col: node.col,
      type: node.type
    }))
  }));

  const edges = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (const from of rows[r].nodes) {
      for (const to of rows[r + 1].nodes) {
        if (Math.abs(from.col - to.col) <= 1) {
          edges.push({ from: from.id, to: to.id });
        }
      }
    }
  }

  return { rows, edges };
}

export function createRun(seed = '16556', options = {}) {
  const expert = options.expert !== false;
  const run = {
    seed: String(seed),
    rngState: seedToState(seed),
    ascension: expert ? 1 : 0,
    screen: 'map',
    act: 1,
    hp: STARTING_HP,
    maxHp: STARTING_HP,
    gold: 0,
    relics: [STARTING_RELIC],
    deck: [],
    nextUid: 0,
    map: null,
    currentRow: -1,
    currentNodeId: null,
    available: [],
    visited: [],
    combat: null,
    pendingReward: null,
    treasureRelic: null,
    treasureGold: 0,
    stats: {
      combats: 0,
      turns: 0,
      cardsPlayed: 0,
      damageDealt: 0,
      damageTaken: 0,
      enemiesKilled: 0,
      goldEarned: 0,
      bossDefeated: false
    }
  };

  for (const [id] of STARTER_DECK) {
    run.deck.push({ uid: `c${run.nextUid++}`, id, upgraded: false });
  }
  run.map = generateMap(run);
  run.available = run.map.rows[0].nodes.map((node) => node.id);
  return run;
}

export function mapNode(run, id) {
  for (const row of run.map.rows) {
    const node = row.nodes.find((candidate) => candidate.id === id);
    if (node) return node;
  }
  return null;
}

export function nodeById(run, id) {
  return mapNode(run, id);
}

export function availableNodes(run) {
  return run.available.map((id) => mapNode(run, id)).filter(Boolean);
}

export function chooseEncounter(run, node) {
  let list;
  if (node.type === 'boss') {
    list = ENCOUNTERS.boss;
  } else if (node.type === 'elite') {
    list = ENCOUNTERS.elite;
  } else if (node.row <= 1) {
    list = ENCOUNTERS.normal.early;
  } else if (node.row <= 3) {
    list = ENCOUNTERS.normal.mid;
  } else {
    list = ENCOUNTERS.normal.late;
  }
  const pick = list[randInt(run, 0, list.length - 1)];
  return [...pick];
}

function advanceMap(run) {
  const next = run.map.edges
    .filter((edge) => edge.from === run.currentNodeId)
    .map((edge) => edge.to);
  run.available = next;
  run.screen = 'map';
  run.combat = null;
  run.pendingReward = null;
  run.treasureRelic = null;
  run.treasureGold = 0;
}

export function chooseNode(run, nodeId) {
  if (run.screen !== 'map') return { ok: false, error: 'not_on_map' };
  if (!run.available.includes(nodeId)) return { ok: false, error: 'node_not_available' };
  const node = mapNode(run, nodeId);
  if (!node) return { ok: false, error: 'unknown_node' };

  run.currentNodeId = node.id;
  run.currentRow = node.row;
  run.available = [];
  run.visited.push(node.id);

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const encounter = chooseEncounter(run, node);
    startCombat(run, encounter, node.type);
  } else if (node.type === 'rest') {
    run.screen = 'rest';
  } else if (node.type === 'treasure') {
    const relicId = rollRelic(run);
    run.treasureRelic = relicId;
    run.treasureGold = relicId ? 0 : 25;
    run.screen = 'treasure';
  } else {
    return { ok: false, error: 'unknown_node_type' };
  }
  return { ok: true, node };
}

export function finishReward(run, choice) {
  if (run.screen !== 'reward' || !run.pendingReward) {
    return { ok: false, error: 'no_pending_reward' };
  }
  if (choice !== 'skip') {
    if (!Number.isInteger(choice) || choice < 0 || choice >= run.pendingReward.cards.length) {
      return { ok: false, error: 'invalid_reward_choice' };
    }
    const id = run.pendingReward.cards[choice];
    run.deck.push({ uid: `c${run.nextUid++}`, id, upgraded: false });
  }
  advanceMap(run);
  return { ok: true };
}

export function restHeal(run) {
  if (run.screen !== 'rest') return { ok: false, error: 'not_at_rest' };
  const rate = run.ascension ? EXPERT_REST_HEAL : NORMAL_REST_HEAL;
  const amount = Math.floor(run.maxHp * rate);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  advanceMap(run);
  return { ok: true, healed: amount };
}

export function restUpgrade(run, uid) {
  if (run.screen !== 'rest') return { ok: false, error: 'not_at_rest' };
  const card = run.deck.find((candidate) => candidate.uid === uid);
  if (!card) return { ok: false, error: 'card_not_in_deck' };
  if (card.upgraded) return { ok: false, error: 'already_upgraded' };
  card.upgraded = true;
  advanceMap(run);
  return { ok: true, card };
}

export function treasureContinue(run) {
  if (run.screen !== 'treasure') return { ok: false, error: 'not_at_treasure' };
  advanceMap(run);
  return { ok: true };
}

export function startRun(seed, options) {
  return createRun(seed, options);
}
