import {
  CARDS,
  cardCost,
  cardDef,
  cardName,
  isExhaustCard
} from './cards.js';
import {
  ENEMIES,
  currentEnemyMove,
  enemyDef,
  enemyMoves
} from './enemies.js';
import { hasRelic } from './relics.js';
import { generateReward } from './rewards.js';
import { randInt, shuffle } from './rng.js';

export const HAND_LIMIT = 10;
export const BASE_DRAW = 5;
export const BASE_ENERGY = 3;
export const REFERENCE_VERSION = '0.1.0';

export function emptyStatuses() {
  return {
    strength: 0,
    dexterity: 0,
    weak: 0,
    vulnerable: 0,
    frail: 0,
    blight: 0,
    furnace: 0,
    oath: 0
  };
}

function statusOf(entity, name) {
  return entity.statuses[name] || 0;
}

function addStatus(entity, name, amount) {
  entity.statuses[name] = Math.max(0, (entity.statuses[name] || 0) + amount);
  return entity.statuses[name];
}

function reduceStatus(entity, name, amount = 1) {
  entity.statuses[name] = Math.max(0, (entity.statuses[name] || 0) - amount);
}

export function calcBlock(entity, base) {
  let value = base + statusOf(entity, 'dexterity');
  if (statusOf(entity, 'frail') > 0) value = Math.floor(value * 0.75);
  return Math.max(0, value);
}

export function playerAttackPerHit(run, target, base) {
  const player = run.combat.player;
  let damage = base + statusOf(player, 'strength');
  if (statusOf(player, 'weak') > 0) damage = Math.floor(damage * 0.75);
  if (statusOf(target, 'vulnerable') > 0) damage = Math.floor(damage * 1.5);
  return Math.max(0, damage);
}

export function enemyAttackPerHit(run, enemy, base) {
  const player = run.combat.player;
  let damage = base + statusOf(enemy, 'strength') + (run.ascension ? 1 : 0);
  if (statusOf(enemy, 'weak') > 0) damage = Math.floor(damage * 0.75);
  if (statusOf(player, 'vulnerable') > 0) damage = Math.floor(damage * 1.5);
  return Math.max(0, damage);
}

function pushEvent(run, kind, text, extra = {}) {
  const combat = run.combat;
  if (!combat) return;
  combat.events.push({ kind, text, ...extra });
  if (combat.events.length > 60) combat.events.shift();
}

export function currentEnemyIntentText(move, preview) {
  const parts = [];
  if (preview.attack > 0) {
    parts.push(preview.hits > 1
      ? `Attack ${preview.attack} x${preview.hits}`
      : `Attack ${preview.attack}`);
  }
  if (move.block) parts.push(`Block ${preview.block}`);
  if (move.buff) {
    for (const [key, value] of Object.entries(move.buff)) {
      parts.push(`Gain ${value} ${key}`);
    }
  }
  if (move.debuff) {
    for (const [key, value] of Object.entries(move.debuff)) {
      parts.push(`Apply ${value} ${key}`);
    }
  }
  if (move.addBurn) parts.push(`Add ${move.addBurn} Burn`);
  if (move.heal) parts.push(`Heal ${move.heal}`);
  return parts.join(' · ') || 'Wait';
}

export function previewEnemyIntent(run, enemy) {
  if (!enemy.alive) return null;
  const move = currentEnemyMove(enemy);
  const hits = move.hits || 1;
  const attack = move.attack ? enemyAttackPerHit(run, enemy, move.attack) : 0;
  const block = move.block ? calcBlock(enemy, move.block) : 0;
  const preview = {
    name: move.name,
    moveId: move.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    attack,
    hits,
    total: attack * hits,
    block,
    buff: move.buff || null,
    debuff: move.debuff || null,
    addBurn: move.addBurn || 0,
    heal: move.heal || 0
  };
  preview.text = currentEnemyIntentText(move, preview);
  return preview;
}

function refreshIntent(run, enemy) {
  enemy.intent = previewEnemyIntent(run, enemy);
  return enemy.intent;
}

export function refreshAllIntents(run) {
  if (!run.combat) return;
  for (const enemy of run.combat.enemies) {
    if (enemy.alive) refreshIntent(run, enemy);
    else enemy.intent = null;
  }
}

function syncPlayerHp(run) {
  run.hp = run.combat.player.hp;
}

function damagePlayerRaw(run, amount, options = {}) {
  const combat = run.combat;
  const player = combat.player;
  let remaining = Math.max(0, amount);
  if (!options.ignoreBlock) {
    const blocked = Math.min(player.block, remaining);
    player.block -= blocked;
    remaining -= blocked;
  }
  if (remaining > 0) {
    player.hp = Math.max(0, player.hp - remaining);
    run.stats.damageTaken += remaining;
    syncPlayerHp(run);
  }
  return remaining;
}

function healPlayer(run, amount) {
  const combat = run.combat;
  const player = combat.player;
  const before = player.hp;
  player.hp = Math.min(maxHpOf(run), player.hp + amount);
  syncPlayerHp(run);
  return player.hp - before;
}

function maxHpOf(run) {
  return run.combat ? run.combat.player.maxHp : run.maxHp;
}

function losePlayerHp(run, amount, options = {}) {
  const combat = run.combat;
  const player = combat.player;
  const floor = options.nonLethal ? 1 : 0;
  const before = player.hp;
  player.hp = Math.max(floor, player.hp - Math.max(0, amount));
  const lost = before - player.hp;
  run.stats.damageTaken += lost;
  syncPlayerHp(run);
  return lost;
}

function addBurnCards(run, count) {
  const combat = run.combat;
  for (let i = 0; i < count; i++) {
    combat.discardPile.push({
      uid: `burn${run.nextUid++}`,
      id: 'burn',
      upgraded: false
    });
  }
  return count;
}

function killEnemy(run, enemy) {
  const combat = run.combat;
  enemy.alive = false;
  enemy.hp = 0;
  enemy.block = 0;
  enemy.intent = null;
  run.stats.enemiesKilled += 1;
  pushEvent(run, 'enemy_died', `${enemy.label} is destroyed.`, { targetUid: enemy.uid });
  if (hasRelic(run, 'cinder_heart')) {
    const healed = healPlayer(run, 2);
    if (healed > 0) {
      pushEvent(run, 'heal', `Cinder Heart restores ${healed} HP.`, { amount: healed });
    }
  }
}

function checkBossPhase(run, enemy) {
  const def = enemyDef(enemy.id);
  if (!def.phases) return;
  let changed = false;
  while (
    enemy.phase < def.phases.length &&
    enemy.hp > 0 &&
    enemy.hp / enemy.maxHp <= def.phases[enemy.phase].threshold
  ) {
    const nextPhase = def.phases[enemy.phase];
    enemy.phase += 1;
    if (nextPhase.buff) {
      for (const [key, value] of Object.entries(nextPhase.buff)) {
        addStatus(enemy, key, value);
      }
    }
    enemy.moveIndex = 0;
    refreshIntent(run, enemy);
    pushEvent(
      run,
      'phase',
      `${enemy.label} enters phase ${enemy.phase}.`,
      { targetUid: enemy.uid, phase: enemy.phase }
    );
    changed = true;
  }
  return changed;
}

function dealEnemyDamage(run, target, perHit, hits) {
  const combat = run.combat;
  let totalHpLoss = 0;
  for (let i = 0; i < hits; i++) {
    if (!target.alive || target.hp <= 0) break;
    const blocked = Math.min(target.block, perHit);
    target.block -= blocked;
    const hpLoss = Math.min(target.hp, Math.max(0, perHit - blocked));
    target.hp -= hpLoss;
    totalHpLoss += hpLoss;
    run.stats.damageDealt += hpLoss;
    if (target.hp <= 0) {
      killEnemy(run, target);
    } else {
      checkBossPhase(run, target);
    }
  }
  return totalHpLoss;
}

function allEnemiesDead(run) {
  return run.combat.enemies.every((enemy) => !enemy.alive);
}

function drawCards(run, count) {
  const combat = run.combat;
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= HAND_LIMIT) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = combat.discardPile;
      combat.discardPile = [];
      shuffle(run, combat.drawPile);
      pushEvent(run, 'shuffle', 'Discard pile shuffled into the draw pile.');
    }
    const card = combat.drawPile.pop();
    if (!card) break;
    combat.hand.push(card);
    drawn += 1;
  }
  return drawn;
}

function tickPlayerBlight(run) {
  const combat = run.combat;
  const player = combat.player;
  if (statusOf(player, 'blight') <= 0) return true;
  const damage = statusOf(player, 'blight');
  player.statuses.blight -= 1;
  const lost = damagePlayerRaw(run, damage, { ignoreBlock: true });
  pushEvent(run, 'blight', `Blight deals ${lost} damage to you.`, { amount: lost });
  if (player.hp <= 0) {
    finishDefeat(run);
    return false;
  }
  return true;
}

export function startPlayerTurn(run) {
  const combat = run.combat;
  const player = combat.player;
  combat.turn += 1;
  combat.phase = 'player';
  player.block = 0;

  if (!tickPlayerBlight(run)) return false;

  if (statusOf(player, 'furnace') > 0) {
    addStatus(player, 'strength', statusOf(player, 'furnace'));
  }

  let energy = combat.maxEnergy + statusOf(player, 'oath');
  if (hasRelic(run, 'ember_quill') && combat.turn === 1) energy += 1;
  combat.energy = energy;

  if (statusOf(player, 'oath') > 0) {
    const lost = losePlayerHp(run, statusOf(player, 'oath') * 2, { nonLethal: true });
    if (lost > 0) {
      pushEvent(run, 'hp_loss', `Ash Oath costs ${lost} HP.`, { amount: lost });
    }
  }

  if (combat.turn === 1 && hasRelic(run, 'iron_leaf')) {
    const block = calcBlock(player, 4);
    player.block += block;
    pushEvent(run, 'block', `Iron Leaf grants ${block} Block.`, { amount: block });
  }

  let draw = BASE_DRAW;
  if (hasRelic(run, 'tide_ink')) draw += 1;
  drawCards(run, draw);

  combat.targetUid = firstAliveEnemy(combat)?.uid || null;
  refreshAllIntents(run);
  run.stats.turns += 1;
  pushEvent(run, 'turn', `Turn ${combat.turn} begins.`, { turn: combat.turn });
  return true;
}

function firstAliveEnemy(combat) {
  return combat.enemies.find((enemy) => enemy.alive) || null;
}

export function startCombat(run, enemyIds, nodeType = 'combat') {
  const combat = {
    nodeType,
    turn: 0,
    phase: 'player',
    energy: 0,
    maxEnergy: BASE_ENERGY,
    hand: [],
    drawPile: run.deck.map((card) => ({ ...card })),
    discardPile: [],
    exhaustPile: [],
    player: {
      hp: run.hp,
      maxHp: run.maxHp,
      block: 0,
      statuses: emptyStatuses()
    },
    enemies: [],
    events: [],
    targetUid: null,
    rewardPreview: null
  };
  shuffle(run, combat.drawPile);
  run.combat = combat;
  run.screen = 'combat';
  run.stats.combats += 1;

  // Labels keep duplicate enemies distinguishable in logs and tests.
  const totals = {};
  for (const id of enemyIds) totals[id] = (totals[id] || 0) + 1;
  const seen = {};
  enemyIds.forEach((id, index) => {
    const def = enemyDef(id);
    const baseHp = randInt(run, def.hp[0], def.hp[1]);
    const maxHp = Math.max(1, Math.round(baseHp * (run.ascension ? 1.15 : 1)));
    const ordinal = seen[id] || 0;
    seen[id] = ordinal + 1;
    const label = totals[id] > 1 ? `${def.name} ${String.fromCharCode(65 + ordinal)}` : def.name;
    combat.enemies.push({
      uid: `e${index}`,
      id,
      name: def.name,
      label,
      hp: maxHp,
      maxHp,
      block: 0,
      statuses: emptyStatuses(),
      phase: 1,
      moveIndex: 0,
      alive: true,
      intent: null
    });
  });

  if (hasRelic(run, 'glass_eye')) {
    for (const enemy of combat.enemies) addStatus(enemy, 'vulnerable', 1);
  }
  for (const enemy of combat.enemies) refreshIntent(run, enemy);

  startPlayerTurn(run);
  return combat;
}

export function playCard(run, uid, targetUid = null) {
  if (!run.combat || run.screen !== 'combat' || run.combat.phase !== 'player') {
    return { ok: false, error: 'not_player_turn' };
  }
  const combat = run.combat;
  const handIndex = combat.hand.findIndex((card) => card.uid === uid);
  if (handIndex < 0) return { ok: false, error: 'card_not_in_hand' };
  const card = combat.hand[handIndex];
  const def = cardDef(card);
  const cost = cardCost(card);
  if (cost < 0) return { ok: false, error: 'unplayable' };
  if (combat.energy < cost) return { ok: false, error: 'not_enough_energy' };

  let target = null;
  if (def.target === 'enemy') {
    target = combat.enemies.find((enemy) => enemy.uid === targetUid && enemy.alive);
    if (!target) target = combat.enemies.find((enemy) => enemy.uid === combat.targetUid && enemy.alive);
    if (!target) target = firstAliveEnemy(combat);
    if (!target) return { ok: false, error: 'no_target' };
    combat.targetUid = target.uid;
  }

  combat.hand.splice(handIndex, 1);
  combat.energy -= cost;
  run.stats.cardsPlayed += 1;
  pushEvent(
    run,
    'play',
    `${cardName(card)}${target ? ` → ${target.label}` : ''}`,
    { cardId: card.id, targetUid: target?.uid || null }
  );

  const player = combat.player;
  const api = {
    run,
    combat,
    player,
    target,
    get handSize() {
      return combat.hand.length;
    },
    damage(enemy, amount, hits = 1) {
      if (!enemy || !enemy.alive) return 0;
      const perHit = playerAttackPerHit(run, enemy, amount);
      const before = enemy.hp;
      const total = dealEnemyDamage(run, enemy, perHit, hits);
      pushEvent(
        run,
        'damage',
        `${enemy.label} takes ${total} damage.`,
        { targetUid: enemy.uid, amount: total, hits, perHit }
      );
      return before - enemy.hp;
    },
    damageAll(amount, hits = 1) {
      let total = 0;
      for (const enemy of combat.enemies) {
        if (!enemy.alive) continue;
        const perHit = playerAttackPerHit(run, enemy, amount);
        const before = enemy.hp;
        const dealt = dealEnemyDamage(run, enemy, perHit, hits);
        total += dealt;
        pushEvent(
          run,
          'damage',
          `${enemy.label} takes ${dealt} damage.`,
          { targetUid: enemy.uid, amount: dealt, hits, perHit }
        );
        void before;
      }
      return total;
    },
    block(amount) {
      const value = calcBlock(player, amount);
      player.block += value;
      pushEvent(run, 'block', `You gain ${value} Block.`, { amount: value });
      return value;
    },
    apply(enemy, name, amount) {
      if (!enemy || !enemy.alive) return;
      addStatus(enemy, name, amount);
      pushEvent(run, 'status', `${enemy.label} gains ${amount} ${name}.`, {
        targetUid: enemy.uid,
        status: name,
        amount
      });
    },
    applyAll(name, amount) {
      for (const enemy of combat.enemies) {
        if (!enemy.alive) continue;
        addStatus(enemy, name, amount);
        pushEvent(run, 'status', `${enemy.label} gains ${amount} ${name}.`, {
          targetUid: enemy.uid,
          status: name,
          amount
        });
      }
    },
    playerStatus(name, amount) {
      addStatus(player, name, amount);
      pushEvent(run, 'status', `You gain ${amount} ${name}.`, { status: name, amount });
    },
    draw(count) {
      return drawCards(run, count);
    },
    energy(amount) {
      combat.energy += amount;
      pushEvent(run, 'energy', `You gain ${amount} Energy.`, { amount });
      return combat.energy;
    },
    heal(amount) {
      const healed = healPlayer(run, amount);
      if (healed > 0) pushEvent(run, 'heal', `You heal ${healed} HP.`, { amount: healed });
      return healed;
    },
    loseHp(amount) {
      const lost = losePlayerHp(run, amount, { nonLethal: true });
      if (lost > 0) pushEvent(run, 'hp_loss', `You lose ${lost} HP.`, { amount: lost });
      return lost;
    },
    addBurn(count) {
      addBurnCards(run, count);
    },
    doubleBlight(enemy) {
      if (!enemy || !enemy.alive) return 0;
      const before = statusOf(enemy, 'blight');
      enemy.statuses.blight = before * 2;
      pushEvent(run, 'status', `${enemy.label}'s Blight becomes ${before * 2}.`, {
        targetUid: enemy.uid,
        status: 'blight',
        amount: before * 2
      });
      return before * 2;
    }
  };

  def.play(api, !!card.upgraded);

  if (isExhaustCard(card)) {
    combat.exhaustPile.push(card);
  } else {
    combat.discardPile.push(card);
  }

  if (player.hp <= 0) {
    finishDefeat(run);
    return { ok: true, ended: 'defeat' };
  }
  if (allEnemiesDead(run)) {
    finishCombatVictory(run);
    return { ok: true, ended: 'victory' };
  }
  if (!combat.enemies.some((enemy) => enemy.uid === combat.targetUid && enemy.alive)) {
    combat.targetUid = firstAliveEnemy(combat)?.uid || null;
  }
  refreshAllIntents(run);
  return { ok: true };
}

function applyEnemyMove(run, enemy) {
  const combat = run.combat;
  const player = combat.player;
  const move = currentEnemyMove(enemy);
  const hits = move.hits || 1;
  let attackPerHit = 0;
  let attackTotal = 0;

  if (move.block) {
    const block = calcBlock(enemy, move.block);
    enemy.block += block;
    pushEvent(run, 'block', `${enemy.label} gains ${block} Block.`, {
      targetUid: enemy.uid,
      amount: block
    });
  }
  if (move.buff) {
    for (const [key, value] of Object.entries(move.buff)) {
      addStatus(enemy, key, value);
      pushEvent(run, 'status', `${enemy.label} gains ${value} ${key}.`, {
        targetUid: enemy.uid,
        status: key,
        amount: value
      });
    }
  }
  if (move.attack) {
    attackPerHit = enemyAttackPerHit(run, enemy, move.attack);
    attackTotal = attackPerHit * hits;
    pushEvent(run, 'enemy_attack', `${enemy.label} uses ${move.name}.`, {
      targetUid: enemy.uid,
      move: move.name,
      perHit: attackPerHit,
      hits
    });
    for (let i = 0; i < hits; i++) {
      if (player.hp <= 0) break;
      const blockedBefore = player.block;
      const hpLoss = damagePlayerRaw(run, attackPerHit);
      if (hpLoss > 0 || blockedBefore > 0) {
        pushEvent(run, 'player_damage', `You take ${hpLoss} damage.`, {
          amount: hpLoss,
          blocked: blockedBefore - player.block
        });
      }
    }
  }
  if (move.debuff && player.hp > 0) {
    for (const [key, value] of Object.entries(move.debuff)) {
      addStatus(player, key, value);
      pushEvent(run, 'status', `You gain ${value} ${key}.`, { status: key, amount: value });
    }
  }
  if (move.addBurn) {
    addBurnCards(run, move.addBurn);
    pushEvent(run, 'burn_added', `${move.addBurn} Burn added to your discard pile.`, {
      amount: move.addBurn
    });
  }
  if (move.heal && enemy.hp > 0) {
    const healed = Math.min(move.heal, enemy.maxHp - enemy.hp);
    enemy.hp += healed;
    if (healed > 0) {
      pushEvent(run, 'heal', `${enemy.label} heals ${healed} HP.`, {
        targetUid: enemy.uid,
        amount: healed
      });
    }
  }
  return { attackPerHit, attackTotal };
}

export function endTurn(run) {
  if (!run.combat || run.screen !== 'combat' || run.combat.phase !== 'player') {
    return { ok: false, error: 'not_player_turn' };
  }
  const combat = run.combat;
  const player = combat.player;
  combat.phase = 'enemy';

  // Burn status cards punish you if they are still in hand.
  const burnsInHand = combat.hand.filter((card) => card.id === 'burn');
  for (let i = 0; i < burnsInHand.length; i++) {
    const lost = damagePlayerRaw(run, 2);
    pushEvent(run, 'burn', `Burn deals ${lost} damage to you.`, { amount: lost });
    if (player.hp <= 0) {
      finishDefeat(run);
      return { ok: true, ended: 'defeat' };
    }
  }

  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  reduceStatus(player, 'weak');
  reduceStatus(player, 'vulnerable');
  reduceStatus(player, 'frail');

  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    enemy.block = 0;

    if (statusOf(enemy, 'blight') > 0) {
      const damage = statusOf(enemy, 'blight');
      reduceStatus(enemy, 'blight');
      const hpLoss = Math.min(enemy.hp, damage);
      enemy.hp -= hpLoss;
      run.stats.damageDealt += hpLoss;
      pushEvent(run, 'blight', `${enemy.label} takes ${hpLoss} Blight damage.`, {
        targetUid: enemy.uid,
        amount: hpLoss
      });
      if (enemy.hp <= 0) {
        killEnemy(run, enemy);
        if (allEnemiesDead(run)) {
          finishCombatVictory(run);
          return { ok: true, ended: 'victory' };
        }
        continue;
      }
      checkBossPhase(run, enemy);
    }

    applyEnemyMove(run, enemy);
    if (player.hp <= 0) {
      finishDefeat(run);
      return { ok: true, ended: 'defeat' };
    }

    const moves = enemyMoves(enemy);
    enemy.moveIndex = (enemy.moveIndex + 1) % moves.length;
    refreshIntent(run, enemy);
    reduceStatus(enemy, 'weak');
    reduceStatus(enemy, 'vulnerable');
    reduceStatus(enemy, 'frail');
  }

  if (allEnemiesDead(run)) {
    finishCombatVictory(run);
    return { ok: true, ended: 'victory' };
  }
  if (player.hp <= 0) {
    finishDefeat(run);
    return { ok: true, ended: 'defeat' };
  }

  startPlayerTurn(run);
  return { ok: true };
}

export function finishCombatVictory(run) {
  const combat = run.combat;
  if (!combat || combat.phase === 'victory' || combat.phase === 'defeat') return;
  combat.phase = 'victory';
  syncPlayerHp(run);
  if (combat.nodeType === 'boss') {
    run.screen = 'victory';
    run.stats.bossDefeated = true;
    pushEvent(run, 'victory', 'The Archivist falls. The Cinder Codex is yours.');
    return;
  }
  const reward = generateReward(run, combat.nodeType === 'elite' ? 'elite' : 'combat');
  run.pendingReward = reward;
  combat.rewardPreview = reward;
  run.screen = 'reward';
  pushEvent(run, 'victory', 'Victory.');
}

export function finishDefeat(run) {
  if (!run.combat) return;
  run.combat.phase = 'defeat';
  run.combat.player.hp = 0;
  run.hp = 0;
  run.screen = 'defeat';
  pushEvent(run, 'defeat', 'Your run ends here.');
}

export function addCardToHand(run, id, upgraded = false) {
  if (!run.combat) throw new Error('No combat');
  const card = {
    uid: `t${run.nextUid++}`,
    id,
    upgraded: !!upgraded
  };
  run.combat.hand.push(card);
  return card;
}

export function addCardToDrawPile(run, id, upgraded = false) {
  if (!run.combat) throw new Error('No combat');
  const card = {
    uid: `t${run.nextUid++}`,
    id,
    upgraded: !!upgraded
  };
  run.combat.drawPile.push(card);
  return card;
}

export function currentTarget(run) {
  if (!run.combat) return null;
  return run.combat.enemies.find((enemy) => enemy.uid === run.combat.targetUid && enemy.alive) ||
    firstAliveEnemy(run.combat);
}

export function getEnemyById(run, uid) {
  return run.combat?.enemies.find((enemy) => enemy.uid === uid) || null;
}

export function getCardById(run, uid) {
  if (!run.combat) return null;
  return run.combat.hand.find((card) => card.uid === uid) ||
    run.combat.drawPile.find((card) => card.uid === uid) ||
    run.combat.discardPile.find((card) => card.uid === uid) ||
    run.combat.exhaustPile.find((card) => card.uid === uid) || null;
}

export function describeCardForUi(card) {
  return {
    uid: card.uid,
    id: card.id,
    name: cardName(card),
    cost: cardCost(card),
    text: cardDef(card).text(!!card.upgraded),
    type: cardDef(card).type,
    rarity: cardDef(card).rarity,
    upgraded: !!card.upgraded,
    target: cardDef(card).target,
    exhaust: isExhaustCard(card)
  };
}

void CARDS;
void ENEMIES;
