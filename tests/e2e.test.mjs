import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './helpers/static-server.mjs';
import { launchChromium } from './helpers/browser.mjs';
import { runBot } from '../tools/bot.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shotsDir = path.join(root, 'docs', 'screenshots');
await fs.mkdir(shotsDir, { recursive: true });

const server = await startStaticServer(path.join(root, 'dist'));
const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(String(error)));

const state = () => page.evaluate(() => window.__CINDER__.getState());
const sceneInfo = () => page.evaluate(() => window.__CINDER__.getSceneInfo());
const shot = (name) => page.screenshot({ path: path.join(shotsDir, name) });

async function waitForCombat() {
  await page.waitForFunction(
    () => window.__CINDER__.getState()?.screen === 'combat' &&
      window.__CINDER__.getSceneInfo().cameraSettled === true,
    { timeout: 10000 }
  );
  await page.waitForTimeout(160);
}

try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
  await page.waitForFunction(() => !document.querySelector('#boot-screen'), { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.__CINDER__.engine), 'playcanvas');
  assert.equal(await page.locator('#title-screen').isVisible(), true);
  await shot('01-title.png');

  // 1. Start a normal run with real DOM input.
  await page.fill('#seed-input', '16556');
  await page.click('#start-run');
  await page.waitForFunction(() => window.__CINDER__.getState()?.screen === 'map', { timeout: 5000 });
  await page.waitForTimeout(600);
  const mapState = await state();
  assert.equal(mapState.available.length, 3);
  assert.equal(await page.locator('#overlay').isVisible(), true);
  assert.equal(await page.locator('.map-node.available').count(), 3);
  await shot('02-map.png');

  // 2. Enter combat with a real map-node click.
  await page.click('.map-node.available');
  await waitForCombat();
  const combatState = await state();
  assert.equal(combatState.screen, 'combat');
  assert.ok(combatState.combat.hand.length > 0);
  const info = await sceneInfo();
  assert.equal(info.engine, 'playcanvas');
  assert.ok(info.cardCount > 0);
  assert.ok(info.enemyCount > 0);

  // 3. Deck viewer works and can be closed.
  await page.click('#deck-button');
  assert.equal(await page.locator('#deck-overlay').isVisible(), true);
  assert.ok((await page.locator('#deck-grid .card-choice').count()) >= 10);
  await page.click('#deck-close');
  assert.equal(await page.locator('#deck-overlay').isVisible(), false);

  // 4. Play a card with a real canvas click at the projected 3D position.
  const cardTarget = await page.evaluate(() => {
    const stateNow = window.__CINDER__.getState();
    const hand = window.__CINDER__.getHand();
    const playable = hand.find((card) =>
      card.cost >= 0 && card.cost <= stateNow.combat.energy && card.screen);
    return playable
      ? { uid: playable.uid, name: playable.name, x: playable.screen.x, y: playable.screen.y }
      : null;
  });
  assert.ok(cardTarget, 'at least one playable card must project to the canvas');
  const playedBefore = (await state()).stats.cardsPlayed;
  await page.mouse.move(cardTarget.x, cardTarget.y);
  await page.waitForTimeout(140);
  await page.mouse.click(cardTarget.x, cardTarget.y);
  await page.waitForFunction(
    (count) => window.__CINDER__.getState().stats.cardsPlayed === count,
    playedBefore + 1,
    { timeout: 5000 }
  );

  // 5. Retarget through the enemy nameplate.
  const enemies = await page.evaluate(() => window.__CINDER__.getEnemyScreenPoints());
  if (enemies.length > 1) {
    const targetUid = enemies[1].uid;
    await page.click(`.enemy-plate[data-enemy="${targetUid}"]`);
    assert.equal((await state()).combat.targetUid, targetUid);
  }

  // 6. End turn through the DOM button; the enemy phase resolves.
  const turnBefore = (await state()).combat.turn;
  await page.click('#end-turn');
  await page.waitForTimeout(450);
  const afterEndTurn = await state();
  assert.equal(afterEndTurn.screen, 'combat');
  assert.equal(afterEndTurn.combat.turn, turnBefore + 1);
  assert.ok(afterEndTurn.combat.events.some((event) => event.kind === 'enemy_attack'));
  await shot('03-combat.png');

  // 7. Replay a complete expert run through the browser hooks and compare it
  //    byte-for-byte with the same bot run executed headlessly in Node.
  const plan = runBot('1', { expert: true });
  assert.equal(plan.run.screen, 'victory');
  assert.ok(plan.actions.length > 100);
  await page.evaluate(() => window.__CINDER__.returnToTitle());
  await page.waitForFunction(() => window.__CINDER__.getState() === null);
  await page.evaluate(() => window.__CINDER__.startRun('1', true));

  const replay = await page.evaluate((actions) => {
    const api = window.__CINDER__;
    const failures = [];
    for (let index = 0; index < actions.length; index++) {
      const action = actions[index];
      let result;
      if (action.type === 'chooseNode') result = api.chooseNode(action.nodeId);
      else if (action.type === 'playCard') result = api.playCard(action.uid, action.targetUid);
      else if (action.type === 'endTurn') result = api.endTurn();
      else if (action.type === 'finishReward') result = api.chooseReward(action.choice);
      else if (action.type === 'restHeal') result = api.restHeal();
      else if (action.type === 'restUpgrade') result = api.restUpgrade(action.uid);
      else if (action.type === 'treasureContinue') result = api.treasureContinue();
      else {
        failures.push({ index, type: action.type, error: 'unknown action' });
        break;
      }
      if (result && result.ok === false) {
        failures.push({ index, type: action.type, error: result.error });
        break;
      }
    }
    const finalState = api.getState();
    return {
      failures,
      screen: finalState?.screen,
      hp: finalState?.hp,
      deck: finalState?.deck.length,
      turns: finalState?.stats.turns,
      cardsPlayed: finalState?.stats.cardsPlayed,
      bossDefeated: finalState?.stats.bossDefeated
    };
  }, plan.actions);
  assert.deepEqual(replay.failures, []);
  assert.equal(replay.screen, 'victory');
  assert.equal(replay.bossDefeated, true);
  assert.equal(replay.cardsPlayed, plan.run.stats.cardsPlayed);

  const expectedFinal = JSON.stringify(plan.run);
  const actualFinal = await page.evaluate(() => JSON.stringify(window.__CINDER__.getState()));
  assert.equal(actualFinal, expectedFinal, 'browser and Node states must match byte-for-byte');
  await page.waitForFunction(
    () => !document.querySelector('#overlay').classList.contains('hidden'),
    { timeout: 5000 }
  );
  const victoryHeading = await page.locator('#overlay-panel h2').innerText();
  assert.match(victoryHeading, /Cinder Codex/);
  await shot('04-victory.png');

  // 8. Capture the reward screen by stopping a second run just before the
  //    first reward pick, then claim it with a real DOM click.
  const firstRewardIndex = plan.actions.findIndex((action) => action.type === 'finishReward');
  assert.ok(firstRewardIndex > 0);
  await page.evaluate(() => window.__CINDER__.startRun('1', true));
  const prefix = await page.evaluate((actions) => {
    const api = window.__CINDER__;
    for (const action of actions) {
      let result;
      if (action.type === 'chooseNode') result = api.chooseNode(action.nodeId);
      else if (action.type === 'playCard') result = api.playCard(action.uid, action.targetUid);
      else if (action.type === 'endTurn') result = api.endTurn();
      if (result && result.ok === false) return { ok: false, error: result.error, action };
    }
    return { ok: true, screen: api.getState()?.screen };
  }, plan.actions.slice(0, firstRewardIndex));
  assert.equal(prefix.ok, true);
  assert.equal(prefix.screen, 'reward');
  assert.equal(await page.locator('#overlay').isVisible(), true);
  assert.equal(await page.locator('#overlay-panel .card-choice').count(), 3);
  await shot('05-reward.png');

  const rewardChoice = plan.actions[firstRewardIndex].choice;
  const deckBefore = (await state()).deck.length;
  if (rewardChoice === 'skip') {
    await page.click('#skip-reward');
  } else {
    await page.click(`[data-reward-index="${rewardChoice}"]`);
  }
  await page.waitForFunction(() => window.__CINDER__.getState()?.screen === 'map', { timeout: 5000 });
  const deckAfter = (await state()).deck.length;
  assert.equal(deckAfter, deckBefore + (rewardChoice === 'skip' ? 0 : 1));
  await page.evaluate(() => window.__CINDER__.returnToTitle());
  await page.waitForFunction(() => window.__CINDER__.getState() === null);
  assert.equal(await page.locator('#title-screen').isVisible(), true);

  assert.deepEqual(errors, [], 'the page must produce no console or page errors');

  console.log('E2E PASS');
  console.log(JSON.stringify({
    clickTest: {
      seed: '16556',
      playedCard: cardTarget.name,
      turnAfterEnd: afterEndTurn.combat.turn,
      targetEnemy: enemies[1]?.uid || null
    },
    fullRun: {
      seed: '1',
      mode: 'expert',
      actions: plan.actions.length,
      screen: replay.screen,
      hp: replay.hp,
      deck: replay.deck,
      turns: replay.turns,
      cardsPlayed: replay.cardsPlayed,
      bossDefeated: replay.bossDefeated,
      byteIdenticalToNode: true
    },
    consoleErrors: errors.length,
    screenshots: [
      'docs/screenshots/01-title.png',
      'docs/screenshots/02-map.png',
      'docs/screenshots/03-combat.png',
      'docs/screenshots/04-victory.png',
      'docs/screenshots/05-reward.png'
    ]
  }, null, 2));
} finally {
  await browser.close();
  await server.close();
}
