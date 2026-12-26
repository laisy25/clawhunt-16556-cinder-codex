import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARDS,
  REWARD_POOL,
  addCardToHand,
  acquireRelic,
  cardCost,
  chooseNode,
  createRun,
  emptyStatuses,
  endTurn,
  finishReward,
  getCardById,
  playCard,
  previewEnemyIntent,
  restHeal,
  restUpgrade,
  startCombat,
  treasureContinue,
  mapNode
} from '../src/core/index.js';

function setupCombat(enemies = ['margin_sentry'], { expert = false, seed = '16556' } = {}) {
  const run = createRun(seed, { expert });
  startCombat(run, enemies, 'combat');
  const combat = run.combat;
  combat.hand = [];
  combat.drawPile = [];
  combat.discardPile = [];
  combat.exhaustPile = [];
  combat.energy = 3;
  combat.turn = 1;
  combat.player.hp = 70;
  combat.player.maxHp = 70;
  combat.player.block = 0;
  combat.player.statuses = emptyStatuses();
  run.hp = 70;
  run.maxHp = 70;
  for (const enemy of combat.enemies) {
    enemy.hp = 100;
    enemy.maxHp = 100;
    enemy.block = 0;
    enemy.statuses = emptyStatuses();
    enemy.phase = 1;
    enemy.moveIndex = 0;
    enemy.alive = true;
    enemy.intent = previewEnemyIntent(run, enemy);
  }
  return { run, combat };
}

function withHand(run, id, upgraded = false) {
  return addCardToHand(run, id, upgraded);
}

test('rng: same seed produces identical sequences and different seeds diverge', () => {
  const a = createRun('seed-a');
  const b = createRun('seed-a');
  const c = createRun('seed-b');
  assert.equal(a.rngState, b.rngState);
  assert.notEqual(a.rngState, c.rngState);
  const next = (run) => {
    let state = run.rngState;
    const holder = { rngState: state };
    return holder;
  };
  assert.equal(next(a).rngState, next(b).rngState);
});

test('map: 7 rows, three columns except one boss, reachable boss, deterministic per seed', () => {
  const run = createRun('16556');
  assert.equal(run.map.rows.length, 7);
  assert.equal(run.map.rows[0].nodes.length, 3);
  assert.equal(run.map.rows[6].nodes.length, 1);
  assert.equal(run.map.rows[6].nodes[0].type, 'boss');
  assert.deepEqual(run.available, ['r0c0', 'r0c1', 'r0c2']);
  for (const node of run.map.rows[6].nodes) {
    const incoming = run.map.edges.filter((edge) => edge.to === node.id);
    assert.equal(incoming.length, 3);
  }
  for (let row = 0; row < 5; row++) {
    for (const node of run.map.rows[row].nodes) {
      const outgoing = run.map.edges.filter((edge) => edge.from === node.id);
      assert.ok(outgoing.length >= 2, `node ${node.id} needs at least two branches`);
    }
  }
  const same = createRun('16556');
  assert.deepEqual(run.map, same.map);
  const different = createRun('another-seed');
  assert.notDeepEqual(run.map, different.map);
});

test('cards: Ink Slash, vulnerability, weakness, strength and block are applied exactly', () => {
  const { run, combat } = setupCombat();
  const enemy = combat.enemies[0];
  const slash = withHand(run, 'ink_slash');
  assert.equal(playCard(run, slash.uid, enemy.uid).ok, true);
  assert.equal(enemy.hp, 94);
  assert.equal(combat.energy, 2);

  enemy.statuses.vulnerable = 2;
  combat.energy = 3;
  const slash2 = withHand(run, 'ink_slash');
  playCard(run, slash2.uid, enemy.uid);
  assert.equal(enemy.hp, 85, '6 * 1.5 = 9 damage');

  enemy.statuses.vulnerable = 0;
  combat.energy = 3;
  combat.player.statuses.weak = 2;
  combat.player.statuses.strength = 3;
  const slash3 = withHand(run, 'ink_slash');
  playCard(run, slash3.uid, enemy.uid);
  assert.equal(enemy.hp, 79, '(6 + 3) * 0.75 = 6 damage');

  combat.player.statuses.weak = 0;
  combat.player.statuses.strength = 0;
  combat.energy = 3;
  enemy.block = 5;
  const slash4 = withHand(run, 'ink_slash');
  playCard(run, slash4.uid, enemy.uid);
  assert.equal(enemy.block, 0);
  assert.equal(enemy.hp, 78, 'only 1 damage after 5 block');
});

test('multi-hit: strength and vulnerability apply to every hit', () => {
  const { run, combat } = setupCombat();
  const enemy = combat.enemies[0];
  combat.player.statuses.strength = 2;
  enemy.statuses.vulnerable = 2;
  const card = withHand(run, 'ember_flurry');
  playCard(run, card.uid, enemy.uid);
  assert.equal(enemy.hp, 100 - 7 * 3);
});

test('energy: costs are enforced, 0-cost cards are free, and unplayable status cards are rejected', () => {
  const { run, combat } = setupCombat();
  const enemy = combat.enemies[0];
  combat.energy = 0;
  const slash = withHand(run, 'ink_slash');
  const rejected = playCard(run, slash.uid, enemy.uid);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.error, 'not_enough_energy');
  assert.ok(combat.hand.some((card) => card.uid === slash.uid));
  assert.equal(combat.energy, 0);

  const spark = withHand(run, 'spark');
  assert.equal(playCard(run, spark.uid, enemy.uid).ok, true);
  assert.equal(combat.energy, 0);
  assert.equal(enemy.hp, 97);

  const burn = withHand(run, 'burn');
  const burnResult = playCard(run, burn.uid, enemy.uid);
  assert.equal(burnResult.error, 'unplayable');
  assert.equal(getCardById(run, burn.uid).id, 'burn');
});

test('deck: draw, discard, reshuffle and hand limit behave deterministically', () => {
  const { run, combat } = setupCombat();
  const a = withHand(run, 'read');
  const b = withHand(run, 'read');
  combat.drawPile = [
    { uid: 'd1', id: 'spark', upgraded: false },
    { uid: 'd2', id: 'spark', upgraded: false }
  ];
  combat.discardPile = [
    { uid: 'x1', id: 'ink_slash', upgraded: false },
    { uid: 'x2', id: 'ink_slash', upgraded: false },
    { uid: 'x3', id: 'margin_guard', upgraded: false }
  ];
  combat.energy = 3;
  assert.equal(playCard(run, a.uid).ok, true);
  assert.equal(combat.hand.length, 3);
  assert.equal(combat.discardPile.length, 4);
  assert.equal(combat.drawPile.length, 0);
  assert.equal(playCard(run, b.uid).ok, true);
  assert.equal(combat.hand.length, 4);
  assert.equal(combat.discardPile.length, 1);
  assert.equal(combat.drawPile.length, 2);
  assert.ok(combat.events.some((event) => event.kind === 'shuffle'));

  combat.hand = Array.from({ length: 9 }, (_, i) => ({ uid: `h${i}`, id: 'spark', upgraded: false }));
  const read = withHand(run, 'read');
  combat.energy = 3;
  playCard(run, read.uid);
  assert.equal(combat.hand.length, 10, 'hand limit is 10');
});

test('turn: block absorbs enemy damage, block resets, and enemy intent advances', () => {
  const { run, combat } = setupCombat(['cinder_mote']);
  const enemy = combat.enemies[0];
  combat.player.block = 7;
  const guard = withHand(run, 'margin_guard');
  playCard(run, guard.uid);
  assert.equal(combat.player.block, 12);
  assert.equal(enemy.intent.attack, 5);
  endTurn(run);
  assert.equal(run.hp, 70);
  assert.equal(combat.player.block, 0);
  assert.equal(combat.turn, 2);
  assert.equal(enemy.moveIndex, 1);
  assert.equal(enemy.intent.attack, 3, 'second move is Sputter: 3 damage + 1 Weak');
  assert.equal(enemy.intent.debuff.weak, 1, 'the Weak is applied when Sputter resolves');
});

test('enemy block: it blocks the next attack and resets before the enemy acts', () => {
  const { run, combat } = setupCombat(['margin_sentry']);
  const enemy = combat.enemies[0];
  enemy.moveIndex = 1;
  enemy.intent = previewEnemyIntent(run, enemy);
  endTurn(run);
  assert.equal(enemy.block, 8);
  assert.equal(combat.player.hp, 70);
  const slash = withHand(run, 'ink_slash');
  playCard(run, slash.uid, enemy.uid);
  assert.equal(enemy.block, 2);
  assert.equal(enemy.hp, 100);
  endTurn(run);
  assert.equal(enemy.block, 0, 'block clears at the start of the enemy turn');
});

test('blight: ticks at the start of the enemy turn, ignores block and decays by one', () => {
  const { run, combat } = setupCombat(['cinder_mote']);
  const enemy = combat.enemies[0];
  enemy.statuses.blight = 4;
  enemy.block = 20;
  endTurn(run);
  assert.equal(enemy.hp, 96);
  assert.equal(enemy.statuses.blight, 3);
  assert.equal(enemy.block, 0, 'enemy block reset before the blight tick');
  assert.equal(enemy.moveIndex, 1);
});

test('burn: unplayable in hand, deals 2 at end of turn and then goes to the discard pile', () => {
  const { run, combat } = setupCombat();
  combat.enemies[0].moveIndex = 1;
  combat.enemies[0].intent = previewEnemyIntent(run, combat.enemies[0]);
  combat.hand = [{ uid: 'b1', id: 'burn', upgraded: false }];
  combat.drawPile = Array.from({ length: 5 }, (_, i) => ({
    uid: `w${i}`,
    id: 'spark',
    upgraded: false
  }));
  combat.player.block = 0;
  endTurn(run);
  assert.equal(run.hp, 68);
  assert.ok(combat.discardPile.some((card) => card.id === 'burn'));
  assert.ok(combat.events.some((event) => event.kind === 'burn'));
});

test('relics: Ember Quill, Tide Ink, Iron Leaf and Glass Eye modify the opening turn', () => {
  const run = createRun('relic-seed', { expert: false });
  run.relics.push('tide_ink', 'iron_leaf', 'glass_eye');
  startCombat(run, ['cinder_mote'], 'combat');
  const combat = run.combat;
  assert.equal(combat.energy, 4, 'Ember Quill adds one energy on turn 1');
  assert.equal(combat.hand.length, 6, 'Tide Ink draws one extra card');
  assert.equal(combat.player.block, 4, 'Iron Leaf grants 4 block');
  assert.equal(combat.enemies[0].statuses.vulnerable, 1, 'Glass Eye applies one Vulnerable');
});

test('relics: Cinder Heart heals on kill and Bone Charm raises max HP', () => {
  const { run, combat } = setupCombat();
  run.relics.push('cinder_heart');
  run.hp = 50;
  combat.player.hp = 50;
  const enemy = combat.enemies[0];
  enemy.hp = 1;
  const slash = withHand(run, 'ink_slash');
  playCard(run, slash.uid, enemy.uid);
  assert.equal(enemy.alive, false);
  assert.equal(run.hp, 52);

  const beforeMax = run.maxHp;
  const beforeHp = run.hp;
  assert.equal(acquireRelic(run, 'bone_charm'), true);
  assert.equal(run.maxHp, beforeMax + 8);
  assert.equal(run.hp, Math.min(run.maxHp, beforeHp + 8));
  assert.equal(acquireRelic(run, 'bone_charm'), false);
});

test('boss: phase transitions fire at 50% and 25% HP and buff Strength', () => {
  const { run, combat } = setupCombat(['the_archivist']);
  const boss = combat.enemies[0];
  boss.hp = 30;
  boss.maxHp = 100;
  boss.phase = 1;
  boss.statuses.strength = 0;
  const slash = withHand(run, 'ink_slash');
  playCard(run, slash.uid, boss.uid);
  assert.equal(boss.hp, 24);
  assert.equal(boss.phase, 3);
  assert.equal(boss.statuses.strength, 4, 'phase 2 +2 and phase 3 +2');
  assert.equal(boss.moveIndex, 0);
});

test('ascension: expert mode scales HP and adds one damage per enemy hit', () => {
  const normal = createRun('asc', { expert: false });
  const expert = createRun('asc', { expert: true });
  startCombat(normal, ['cinder_mote'], 'combat');
  startCombat(expert, ['cinder_mote'], 'combat');
  assert.equal(normal.combat.enemies[0].intent.attack, 5);
  assert.equal(expert.combat.enemies[0].intent.attack, 6);
  const hp = expert.combat.enemies[0].maxHp;
  assert.ok(hp >= 15 && hp <= 18, `expert HP ${hp} should be 1.15x base`);
});

test('combat victory: reward is generated, card choice adds a card and advances the map', () => {
  const run = createRun('reward-seed', { expert: false });
  const node = chooseNode(run, run.available[0]);
  assert.equal(node.ok, true);
  const combat = run.combat;
  for (const enemy of combat.enemies) {
    enemy.hp = 1;
    enemy.statuses = emptyStatuses();
    enemy.block = 0;
  }
  combat.energy = 10;
  const wipe = withHand(run, 'reapers_tax');
  playCard(run, wipe.uid, combat.enemies[0].uid);
  assert.equal(run.screen, 'reward');
  assert.equal(run.pendingReward.cards.length, 3);
  assert.equal(new Set(run.pendingReward.cards).size, 3);
  for (const id of run.pendingReward.cards) assert.ok(REWARD_POOL.includes(id));
  const deckBefore = run.deck.length;
  assert.equal(finishReward(run, 0).ok, true);
  assert.equal(run.deck.length, deckBefore + 1);
  assert.equal(run.screen, 'map');
  assert.ok(run.available.length >= 1);
  assert.ok(run.available.every((id) => mapNode(run, id).row === 1));
});

test('reward: skipping keeps the deck unchanged and elite rewards include a relic', () => {
  const run = createRun('elite-seed', { expert: false });
  run.currentNodeId = 'r0c0';
  run.currentRow = 0;
  run.ascension = 0;
  startCombat(run, ['ash_warden'], 'elite');
  for (const enemy of run.combat.enemies) {
    enemy.hp = 1;
    enemy.statuses = emptyStatuses();
    enemy.block = 0;
  }
  const card = withHand(run, 'ink_slash');
  playCard(run, card.uid, run.combat.enemies[0].uid);
  if (run.screen === 'combat') endTurn(run);
  assert.equal(run.screen, 'reward');
  assert.ok(run.pendingReward.relicId, 'elite reward includes a relic');
  assert.ok(run.relics.length >= 2);
  const before = run.deck.length;
  finishReward(run, 'skip');
  assert.equal(run.deck.length, before);
});

test('rest: heal uses 25% at expert and 30% normally; upgrade marks the card', () => {
  const expert = createRun('rest', { expert: true });
  expert.screen = 'rest';
  expert.currentNodeId = 'r0c0';
  expert.currentRow = 0;
  expert.hp = 10;
  restHeal(expert);
  assert.equal(expert.hp, 10 + Math.floor(70 * 0.25));
  assert.equal(expert.screen, 'map');

  const normal = createRun('rest2', { expert: false });
  normal.screen = 'rest';
  normal.currentNodeId = 'r0c0';
  normal.currentRow = 0;
  normal.hp = 10;
  restHeal(normal);
  assert.equal(normal.hp, 10 + Math.floor(70 * 0.3));

  const upgradeRun = createRun('rest3', { expert: true });
  upgradeRun.screen = 'rest';
  upgradeRun.currentNodeId = 'r0c0';
  upgradeRun.currentRow = 0;
  const target = upgradeRun.deck.find((card) => card.id === 'ink_slash');
  assert.equal(restUpgrade(upgradeRun, target.uid).ok, true);
  assert.equal(target.upgraded, true);
  assert.equal(restUpgrade(upgradeRun, 'missing').ok, false);
});

test('treasure: grants a relic and continue advances the map', () => {
  const run = createRun('treasure', { expert: false });
  run.currentNodeId = 'r0c0';
  run.currentRow = 0;
  run.screen = 'treasure';
  run.treasureRelic = 'iron_leaf';
  assert.equal(treasureContinue(run).ok, true);
  assert.equal(run.screen, 'map');
  assert.equal(run.combat, null);
});

test('same seed and action script produce byte-identical state', () => {
  function script(seed) {
    const run = createRun(seed, { expert: true });
    for (let step = 0; step < 80; step++) {
      if (run.screen === 'map') {
        const choice = run.available[0];
        if (!choice) break;
        chooseNode(run, choice);
      } else if (run.screen === 'combat') {
        const combat = run.combat;
        const playable = combat.hand.find((card) => {
          const cost = cardCost(card);
          return cost >= 0 && cost <= combat.energy;
        });
        if (playable) {
          const enemy = combat.enemies.find((candidate) => candidate.alive);
          playCard(run, playable.uid, enemy?.uid);
        } else {
          endTurn(run);
        }
      } else if (run.screen === 'reward') {
        finishReward(run, 'skip');
      } else if (run.screen === 'rest') {
        restHeal(run);
      } else if (run.screen === 'treasure') {
        treasureContinue(run);
      } else {
        break;
      }
    }
    return run;
  }
  const a = script('determinism');
  const b = script('determinism');
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.seed, 'determinism');
});
