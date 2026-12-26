// A deterministic, one-ply heuristic bot used to prove a run can be completed
// without human input. It is also a reference for the Agent playtest plan:
// it only observes state exposed by the public core, never internal flags.

import {
  CARDS,
  availableNodes,
  cardCost,
  cardDef,
  cardName,
  chooseNode,
  createRun,
  endTurn,
  finishReward,
  playCard,
  restHeal,
  restUpgrade,
  treasureContinue
} from '../src/core/index.js';

const REWARD_RARITY_SCORE = { rare: 30, uncommon: 18, common: 8 };

const UPGRADE_PRIORITY = [
  'final_judgment',
  'inferno',
  'oath',
  'furnace',
  'catalyze',
  'ember_flurry',
  'twin_fang',
  'verdict',
  'riptide',
  'phoenix_page',
  'reapers_tax',
  'sanctum',
  'blight_ink',
  'brand',
  'bulwark',
  'ash_veil',
  'cinder_barrier',
  'siphon',
  'margin_guard',
  'ink_slash',
  'read',
  'quick_notes',
  'spark',
  'overload'
];

export function evaluateRun(run) {
  if (run.screen === 'defeat') return -1e9;
  if (run.screen === 'victory') return 1e9;
  if (run.screen === 'reward') return 1e9;
  if (run.screen !== 'combat' || !run.combat) return 0;
  const combat = run.combat;
  const player = combat.player;
  let score = player.hp * 3;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    score -= enemy.hp * 2;
    score -= enemy.block * 0.5;
    score += Math.min(enemy.statuses.blight || 0, enemy.hp) * 1.2;
    score += (enemy.statuses.vulnerable || 0) * 2.0;
  }
  let incoming = 0;
  for (const enemy of combat.enemies) {
    if (enemy.alive && enemy.intent) incoming += enemy.intent.total || 0;
  }
  const blocked = Math.min(player.block, incoming);
  score -= (incoming - blocked) * 4;
  score += blocked * 0.2;
  score += (player.statuses.strength || 0) * 2;
  score += (player.statuses.furnace || 0) * 2;
  const oath = player.statuses.oath || 0;
  score += oath * (player.hp > 32 ? 2 : -3);
  score += combat.hand.length * 0.8;
  score += combat.energy * 0.2;
  return score;
}

function cardScore(run, id) {
  const def = CARDS[id];
  let score = REWARD_RARITY_SCORE[def.rarity] || 0;
  const copies = run.deck.filter((card) => card.id === id).length;
  const blightSources = run.deck.filter((card) =>
    ['blight_ink', 'catalyze', 'inferno', 'final_judgment', 'blight_leech'].includes(card.id)
  ).length;
  switch (id) {
    case 'final_judgment':
      score += blightSources > 0 ? 18 : -20;
      break;
    case 'catalyze':
      score += blightSources > 0 ? 12 : -12;
      break;
    case 'inferno':
      score += 12;
      break;
    case 'oath':
      score += 16;
      break;
    case 'furnace':
      score += 14;
      break;
    case 'phoenix_page':
      score += 12;
      break;
    case 'blight_ink':
      score += 10;
      break;
    case 'ember_flurry':
    case 'twin_fang':
      score += 8;
      break;
    case 'verdict':
    case 'ripdide':
      score += 5;
      break;
    case 'sanctum':
    case 'reapers_tax':
    case 'bulwark':
    case 'ash_veil':
    case 'cinder_barrier':
    case 'siphon':
      score += 5;
      break;
    case 'brand':
      score += 4;
      break;
    case 'read':
    case 'quick_notes':
      score += 3;
      break;
    case 'spark':
      score += 2;
      break;
    case 'overload':
      score += 1;
      break;
    default:
      break;
  }
  if (copies >= 2) score -= 6;
  if (copies >= 3) score -= 6;
  return score;
}

export function chooseReward(run) {
  const reward = run.pendingReward;
  if (!reward || !reward.cards.length) return 'skip';
  const scored = reward.cards.map((id, index) => ({ id, index, score: cardScore(run, id) }));
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const best = scored[0];
  if (run.deck.length >= 26 && CARDS[best.id].rarity === 'common') return 'skip';
  if (best.score < 8) return 'skip';
  return best.index;
}

export function chooseMapNode(run) {
  const nodes = availableNodes(run);
  if (!nodes.length) return null;
  const hpRatio = run.hp / run.maxHp;
  const scored = nodes.map((node) => {
    let score;
    if (node.type === 'boss') score = 1000;
    else if (node.type === 'treasure') score = 100;
    else if (node.type === 'rest') score = hpRatio < 0.78 ? 90 : 38;
    else if (node.type === 'elite') score = hpRatio > 0.7 ? 55 : -10;
    else score = 30;
    return { node, score };
  });
  scored.sort((a, b) => b.score - a.score || a.node.col - b.node.col);
  return scored[0].node;
}

export function chooseRestAction(run) {
  const hpRatio = run.hp / run.maxHp;
  if (hpRatio < 0.62) return { type: 'heal' };
  for (const card of run.deck) {
    if (card.upgraded) continue;
    return { type: 'upgrade', uid: card.uid };
  }
  // All cards are upgraded; priority list order is irrelevant then.
  return { type: 'heal' };
}

export function chooseUpgradeUid(run) {
  for (const id of UPGRADE_PRIORITY) {
    const card = run.deck.find((candidate) => candidate.id === id && !candidate.upgraded);
    if (card) return card.uid;
  }
  return run.deck.find((card) => !card.upgraded)?.uid || null;
}

function chooseAction(run) {
  const combat = run.combat;
  if (!combat || combat.phase !== 'player') return null;
  const base = evaluateRun(run);
  let best = null;
  for (const card of combat.hand) {
    const def = cardDef(card);
    const cost = cardCost(card);
    if (cost < 0 || cost > combat.energy) continue;
    const targets = def.target === 'enemy'
      ? combat.enemies.filter((enemy) => enemy.alive).map((enemy) => enemy.uid)
      : [null];
    for (const targetUid of targets) {
      const clone = JSON.parse(JSON.stringify(run));
      const result = playCard(clone, card.uid, targetUid);
      if (!result.ok) continue;
      const score = evaluateRun(clone);
      if (!best || score > best.score) {
        best = { uid: card.uid, targetUid, score, cardName: cardName(card) };
      }
    }
  }
  if (!best || best.score <= base + 0.01) return null;
  return best;
}

export function playBotTurn(run, options = {}) {
  let actions = 0;
  const acts = [];
  while (
    run.screen === 'combat' &&
    run.combat &&
    run.combat.phase === 'player' &&
    actions < 60
  ) {
    const action = chooseAction(run);
    if (!action) break;
    const result = playCard(run, action.uid, action.targetUid);
    if (!result.ok) break;
    options.actions?.push({ type: 'playCard', uid: action.uid, targetUid: action.targetUid });
    acts.push(action.cardName);
    actions += 1;
    if (run.screen !== 'combat') break;
  }
  if (run.screen === 'combat' && run.combat?.phase === 'player') {
    endTurn(run);
    options.actions?.push({ type: 'endTurn' });
  }
  if (options.trace) options.trace.push(...acts);
  return acts;
}

export function runBot(seed, options = {}) {
  const run = createRun(seed, { expert: options.expert !== false });
  const trace = [];
  const actions = [];
  let steps = 0;
  while (steps < 6000 && !['victory', 'defeat'].includes(run.screen)) {
    steps += 1;
    if (run.screen === 'map') {
      const node = chooseMapNode(run);
      if (!node) break;
      trace.push(`map:${node.type}@${node.id}`);
      actions.push({ type: 'chooseNode', nodeId: node.id });
      chooseNode(run, node.id);
    } else if (run.screen === 'combat') {
      const acts = playBotTurn(run, { trace: [], actions });
      trace.push(`combat:${acts.join(',')}`);
    } else if (run.screen === 'reward') {
      const choice = chooseReward(run);
      trace.push(`reward:${choice === 'skip' ? 'skip' : run.pendingReward.cards[choice]}`);
      actions.push({ type: 'finishReward', choice });
      finishReward(run, choice);
    } else if (run.screen === 'rest') {
      const hpRatio = run.hp / run.maxHp;
      if (hpRatio < 0.62) {
        trace.push('rest:heal');
        actions.push({ type: 'restHeal' });
        restHeal(run);
      } else {
        const uid = chooseUpgradeUid(run);
        if (uid) {
          const card = run.deck.find((candidate) => candidate.uid === uid);
          trace.push(`rest:upgrade:${card.id}`);
          actions.push({ type: 'restUpgrade', uid });
          restUpgrade(run, uid);
        } else {
          trace.push('rest:heal');
          actions.push({ type: 'restHeal' });
          restHeal(run);
        }
      }
    } else if (run.screen === 'treasure') {
      trace.push(`treasure:${run.treasureRelic || `gold+${run.treasureGold}`}`);
      actions.push({ type: 'treasureContinue' });
      treasureContinue(run);
    } else {
      break;
    }
  }
  return { run, trace, actions, steps };
}

export function botTrace(seed, options = {}) {
  return runBot(seed, options);
}
