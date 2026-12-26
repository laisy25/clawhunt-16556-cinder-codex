import {
  RELICS,
  STATUS_INFO,
  cardCost,
  cardDef,
  cardName,
  chooseNode,
  createRun,
  currentTarget,
  endTurn,
  finishReward,
  mapNode,
  playCard,
  restHeal,
  restUpgrade,
  treasureContinue
} from './core/index.js';
import { BoardScene } from './render/scene.js';
import { cardImageDataUrlById } from './render/art.js';

const $ = (selector) => document.querySelector(selector);

const els = {
  titleScreen: $('#title-screen'),
  startRun: $('#start-run'),
  seedInput: $('#seed-input'),
  expertToggle: $('#expert-toggle'),
  hud: $('#hud'),
  hpFill: $('#hp-fill'),
  hpValue: $('#hp-value'),
  goldValue: $('#gold-value'),
  relics: $('#relics'),
  playerStatuses: $('#player-statuses'),
  roomLabel: $('#room-label'),
  drawCount: $('#draw-count'),
  discardCount: $('#discard-count'),
  exhaustCount: $('#exhaust-count'),
  deckButton: $('#deck-button'),
  enemyPlates: $('#enemy-plates'),
  combatControls: $('#combat-controls'),
  energyValue: $('#energy-value'),
  energyMax: $('#energy-orb .energy-max'),
  combatLog: $('#combat-log'),
  endTurn: $('#end-turn'),
  toast: $('#toast'),
  overlay: $('#overlay'),
  overlayPanel: $('#overlay-panel'),
  deckOverlay: $('#deck-overlay'),
  deckTitle: $('#deck-title'),
  deckGrid: $('#deck-grid'),
  deckClose: $('#deck-close')
};

let run = null;
let deckMode = null;
let toastTimer = null;

const scene = new BoardScene($('#game-canvas'), {
  onCardClick: handleCardClick,
  onEnemyClick: handleEnemyClick
});

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function showToast(message) {
  if (!message) return;
  if (toastTimer) clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 1800);
}

function errorMessage(code) {
  const messages = {
    not_player_turn: 'It is not your turn.',
    card_not_in_hand: 'That card is no longer in your hand.',
    unplayable: 'That card cannot be played.',
    not_enough_energy: 'Not enough energy.',
    no_target: 'No living target.',
    not_on_map: 'The map is not active.',
    node_not_available: 'That path is not open.',
    no_pending_reward: 'There is no reward to claim.',
    invalid_reward_choice: 'Invalid reward choice.',
    not_at_rest: 'You are not at a rest site.',
    card_not_in_deck: 'That card is not in your deck.',
    already_upgraded: 'That card is already upgraded.',
    not_at_treasure: 'There is nothing to open.'
  };
  return messages[code] || code || 'That action is not available.';
}

function render() {
  const screen = run ? run.screen : 'title';
  els.titleScreen.classList.toggle('hidden', !!run);
  els.hud.classList.toggle('hidden', !run);
  els.combatControls.classList.toggle('hidden', screen !== 'combat');
  scene.renderState(run);
  renderHud(screen);
  renderEnemyPlates();
  renderCombatControls();
  renderOverlay(screen);
  renderDeckOverlay();
  updateEnemyPlatePositions();
}

function renderHud(screen) {
  if (!run) return;
  els.hpFill.style.width = `${Math.max(0, Math.min(100, (run.hp / run.maxHp) * 100))}%`;
  els.hpValue.textContent = `${run.hp} / ${run.maxHp}`;
  els.goldValue.textContent = String(run.gold);
  els.relics.innerHTML = run.relics
    .map((id) => {
      const relic = RELICS[id];
      return `<span class="relic" title="${escapeHtml(relic?.desc || '')}">${escapeHtml(relic?.name || id)}</span>`;
    })
    .join('');
  els.playerStatuses.innerHTML = run.combat ? statusChips(run.combat.player.statuses, true) : '';
  els.drawCount.textContent = String(run.combat?.drawPile.length ?? 0);
  els.discardCount.textContent = String(run.combat?.discardPile.length ?? 0);
  els.exhaustCount.textContent = String(run.combat?.exhaustPile.length ?? 0);
  const labels = {
    map: 'Choose a path',
    combat: `Combat · Turn ${run.combat?.turn ?? 1}`,
    reward: 'Spoils of the archive',
    rest: 'Cold hearth',
    treasure: 'Treasure',
    victory: 'Victory',
    defeat: 'Defeat'
  };
  els.roomLabel.textContent = labels[screen] || '';
}

function statusChips(statuses, forPlayer) {
  if (!statuses) return '';
  const keys = forPlayer
    ? ['strength', 'dexterity', 'weak', 'vulnerable', 'frail', 'blight', 'furnace', 'oath']
    : ['strength', 'dexterity', 'weak', 'vulnerable', 'frail', 'blight'];
  const negative = new Set(['weak', 'vulnerable', 'frail', 'blight']);
  return keys
    .filter((key) => (statuses[key] || 0) > 0)
    .map((key) => {
      const info = STATUS_INFO[key];
      const cls = negative.has(key) ? 'negative' : 'positive';
      return `<span class="status ${cls}" title="${escapeHtml(info?.desc || '')}">${escapeHtml(info?.short || key)} ${statuses[key]}</span>`;
    })
    .join('');
}

function renderEnemyPlates() {
  if (!run || run.screen !== 'combat' || !run.combat) {
    els.enemyPlates.innerHTML = '';
    return;
  }
  const combat = run.combat;
  els.enemyPlates.innerHTML = combat.enemies
    .filter((enemy) => enemy.alive)
    .map((enemy) => {
      const selected = enemy.uid === combat.targetUid;
      const pct = `${Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100))}%`;
      const block = enemy.block > 0 ? ` · ${enemy.block} Block` : '';
      const intent = enemy.intent ? escapeHtml(enemy.intent.text) : '';
      return `<div class="enemy-plate${selected ? ' selected' : ''}" data-enemy="${enemy.uid}">
        <div class="enemy-name">${escapeHtml(enemy.label)}</div>
        <div class="enemy-hp">
          <div class="bar"><div class="fill" style="width:${pct}"></div></div>
          <span>${enemy.hp}/${enemy.maxHp}${block}</span>
        </div>
        <div class="intent">${intent}</div>
        <div class="enemy-status">${statusChips(enemy.statuses, false)}</div>
      </div>`;
    })
    .join('');
  updateEnemyPlatePositions();
}

function updateEnemyPlatePositions() {
  if (!run || run.screen !== 'combat') return;
  for (const plate of els.enemyPlates.querySelectorAll('.enemy-plate')) {
    const anchor = scene.getEnemyAnchor(plate.dataset.enemy);
    if (!anchor) {
      plate.style.display = 'none';
      continue;
    }
    plate.style.display = '';
    plate.style.left = `${anchor.x}px`;
    plate.style.top = `${anchor.y + 8}px`;
  }
}

function renderCombatControls() {
  if (!run || run.screen !== 'combat' || !run.combat) return;
  const combat = run.combat;
  els.energyValue.textContent = String(combat.energy);
  const oath = combat.player.statuses.oath || 0;
  els.energyMax.textContent = `/ ${combat.maxEnergy + oath}`;
  const recent = combat.events.slice(-4);
  els.combatLog.innerHTML = recent.map((event) => `<p>${escapeHtml(event.text)}</p>`).join('');
}

function mapIcon(type) {
  const icons = {
    combat: '<path d="M5 3l14 13M19 3L5 16M8 20l-3-3M16 20l3-3"/>',
    elite: '<path d="M12 3a7 7 0 00-7 7c0 3 1.5 4.5 3 5.5V19h8v-3.5c1.5-1 3-2.5 3-5.5a7 7 0 00-7-7z"/><circle cx="9" cy="11" r="0.8" fill="currentColor"/><circle cx="15" cy="11" r="0.8" fill="currentColor"/><path d="M9.5 19v2M14.5 19v2"/>',
    rest: '<path d="M12 3c2 3 4 5 4 9a4 4 0 01-8 0c0-2 1-3 1-5 1 1 2 2 3 2 0-2-.5-4 0-6z"/><path d="M5 21h14"/>',
    treasure: '<path d="M12 3l7 6-7 12L5 9z"/><path d="M5 9h14M9 9l3 12M15 9l-3 12"/>',
    boss: '<path d="M4 8l4 4 4-6 4 6 4-4v11H4z"/><path d="M4 19h16"/>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[type] || icons.combat}</svg>`;
}

function mapNodeLabel(type) {
  return { combat: 'Combat', elite: 'Elite', rest: 'Rest', treasure: 'Treasure', boss: 'Boss' }[type] || type;
}

function renderOverlay(screen) {
  if (!run || screen === 'combat' || screen === 'title') {
    els.overlay.classList.add('hidden');
    return;
  }
  let html = '';
  if (screen === 'map') html = mapMarkup();
  else if (screen === 'reward') html = rewardMarkup();
  else if (screen === 'rest') html = restMarkup();
  else if (screen === 'treasure') html = treasureMarkup();
  else if (screen === 'victory' || screen === 'defeat') html = resultMarkup(screen);
  if (!html) {
    els.overlay.classList.add('hidden');
    return;
  }
  els.overlayPanel.innerHTML = html;
  els.overlay.classList.remove('hidden');
}

function mapMarkup() {
  const xFor = (col) => 93 + col * 187;
  const yFor = (row) => 30 + row * 63;
  const current = run.currentNodeId;
  const available = new Set(run.available);
  const visited = new Set(run.visited);
  const edges = run.map.edges.map((edge) => {
    const from = mapNode(run, edge.from);
    const to = mapNode(run, edge.to);
    const classes = ['map-edge'];
    if (edge.from === current && available.has(edge.to)) classes.push('available');
    else if (visited.has(edge.from) && visited.has(edge.to)) classes.push('visited');
    return `<line class="${classes.join(' ')}" x1="${xFor(from.col)}" y1="${yFor(from.row)}" x2="${xFor(to.col)}" y2="${yFor(to.row)}"></line>`;
  }).join('');
  const nodes = run.map.rows.flatMap((row) => row.nodes.map((node) => {
    const classes = ['map-node'];
    if (node.type === 'boss') classes.push('boss');
    if (available.has(node.id)) classes.push('available');
    if (visited.has(node.id)) classes.push('visited');
    if (current === node.id) classes.push('current');
    const xPct = (xFor(node.col) / 560) * 100;
    const yPct = (yFor(node.row) / 452) * 100;
    return `<button type="button" class="${classes.join(' ')}" data-node="${node.id}" style="left:${xPct}%;top:${yPct}%">${mapIcon(node.type)}<span>${mapNodeLabel(node.type)}</span></button>`;
  })).join('');
  return `<div class="overlay-kicker">ACT I · THE ASH STACK</div>
    <h2>Choose your path</h2>
    <p>Seven floors stand between you and The Archivist. Forked routes trade safety for power: rest sites heal or upgrade, treasures and elites offer relics, and the boss waits at the bottom.</p>
    <div class="map-board"><svg viewBox="0 0 560 452" preserveAspectRatio="none">${edges}</svg>${nodes}</div>
    <div class="actions"><span class="hint">Gold-glowing nodes are reachable this step. The route cannot be undone.</span></div>`;
}

function rewardMarkup() {
  const reward = run.pendingReward;
  if (!reward) return '';
  const cards = reward.cards.map((id, index) => {
    const card = { id, upgraded: false };
    const name = cardName(card);
    return `<button type="button" class="card-choice" data-reward-index="${index}">
      <img src="${cardImageDataUrlById(id, false)}" alt="${escapeHtml(name)}">
      <span class="micro">${escapeHtml(name)}</span>
    </button>`;
  }).join('');
  const relic = reward.relicId
    ? `<div class="reward-relic"><b>${escapeHtml(RELICS[reward.relicId].name)}</b><small>${escapeHtml(RELICS[reward.relicId].desc)}</small></div>`
    : '';
  return `<div class="overlay-kicker">SPOILS</div>
    <h2>The archive yields</h2>
    <div class="reward-head">
      <span class="gold-text">+${reward.gold} Gold</span>
      <span class="gold-text">Deck: ${run.deck.length} cards</span>
    </div>
    ${relic}
    <p>Choose one card to add to your deck, or walk away. A leaner deck is often a sharper deck.</p>
    <div class="card-grid">${cards}</div>
    <div class="actions"><button type="button" id="skip-reward" class="ghost-button">Skip card</button></div>`;
}

function restMarkup() {
  const rate = run.ascension ? 0.25 : 0.3;
  const heal = Math.floor(run.maxHp * rate);
  const canUpgrade = run.deck.some((card) => !card.upgraded);
  return `<div class="overlay-kicker">REST SITE</div>
    <h2>A cold hearth</h2>
    <p>HP ${run.hp}/${run.maxHp} · ${run.deck.length} cards. Choose one: recover or sharpen a card permanently.</p>
    <div class="choice-row">
      <button type="button" class="choice-card" id="rest-heal">
        <b>Rest by the embers</b>
        <span>Heal ${heal} HP (${Math.round(rate * 100)}% of Max HP).</span>
      </button>
      <button type="button" class="choice-card" id="rest-upgrade" ${canUpgrade ? '' : 'disabled'}>
        <b>Scrape the binding</b>
        <span>${canUpgrade ? 'Upgrade one card in your deck for the rest of this run.' : 'All of your cards are already upgraded.'}</span>
      </button>
    </div>`;
}

function treasureMarkup() {
  if (run.treasureRelic) {
    const relic = RELICS[run.treasureRelic];
    return `<div class="overlay-kicker">TREASURE</div>
      <h2>The seal gives way</h2>
      <div class="relic-showcase">
        <div class="relic-glyph">${escapeHtml(relic.name.slice(0, 1))}</div>
        <div><b>${escapeHtml(relic.name)}</b><span>${escapeHtml(relic.desc)}</span></div>
      </div>
      <div class="actions"><button type="button" class="primary-button" id="treasure-continue">Continue</button></div>`;
  }
  return `<div class="overlay-kicker">TREASURE</div>
    <h2>The seal gives way</h2>
    <p>Only empty slots remain. You collect ${run.treasureGold} extra Gold instead.</p>
    <div class="actions"><button type="button" class="primary-button" id="treasure-continue">Continue</button></div>`;
}

function resultMarkup(screen) {
  const win = screen === 'victory';
  const stats = run.stats;
  return `<div class="overlay-kicker">${win ? 'RUN COMPLETE' : 'RUN ENDED'}</div>
    <h2>${win ? 'The Cinder Codex is yours' : 'The archive keeps your name'}</h2>
    <p>${win
      ? 'The Archivist is unbound, and the burning archive falls quiet. The Codex opens to your hand.'
      : 'The ink closes over the page. The archive remembers that you tried.'}</p>
    <div class="result-grid">
      <div class="result-stat"><span>HP</span><b>${run.hp}/${run.maxHp}</b></div>
      <div class="result-stat"><span>Gold</span><b>${run.gold}</b></div>
      <div class="result-stat"><span>Deck</span><b>${run.deck.length}</b></div>
      <div class="result-stat"><span>Turns</span><b>${stats.turns}</b></div>
      <div class="result-stat"><span>Combats</span><b>${stats.combats}</b></div>
      <div class="result-stat"><span>Enemies</span><b>${stats.enemiesKilled}</b></div>
    </div>
    <p class="hint">Seed ${escapeHtml(run.seed)} · Ascension ${run.ascension ? 'I' : '0'}</p>
    <div class="actions"><button type="button" class="primary-button" id="return-title">Return to title</button></div>`;
}

function renderDeckOverlay() {
  if (!deckMode || !run) {
    els.deckOverlay.classList.add('hidden');
    return;
  }
  const upgrade = deckMode === 'upgrade';
  els.deckOverlay.classList.remove('hidden');
  els.deckTitle.textContent = upgrade ? 'Upgrade a card' : `Your deck · ${run.deck.length} cards`;
  const cards = run.deck
    .filter((card) => !upgrade || !card.upgraded)
    .slice()
    .sort((a, b) => {
      const ca = cardCost(a);
      const cb = cardCost(b);
      if (ca !== cb) return ca - cb;
      return cardName(a).localeCompare(cardName(b));
    });
  if (!cards.length) {
    els.deckGrid.innerHTML = `<p class="hint">Every card in this deck is already upgraded.</p>`;
    return;
  }
  els.deckGrid.innerHTML = cards.map((card) => {
    const name = cardName(card);
    if (upgrade) {
      return `<button type="button" class="card-choice" data-upgrade-uid="${card.uid}">
        <img src="${cardImageDataUrlById(card.id, card.upgraded)}" alt="${escapeHtml(name)}">
        <span class="micro">${escapeHtml(name)}</span>
      </button>`;
    }
    return `<div class="card-choice deck-card">
      <img src="${cardImageDataUrlById(card.id, card.upgraded)}" alt="${escapeHtml(name)}">
      <span class="micro">${escapeHtml(name)}</span>
    </div>`;
  }).join('');
}

function handleCardClick(uid) {
  if (!run || run.screen !== 'combat' || !run.combat || run.combat.phase !== 'player') return;
  const target = currentTarget(run);
  const result = playCard(run, uid, target?.uid);
  if (!result.ok) {
    showToast(errorMessage(result.error));
    return;
  }
  render();
}

function handleEnemyClick(uid) {
  if (!run || run.screen !== 'combat' || !run.combat || run.combat.phase !== 'player') return;
  const enemy = run.combat.enemies.find((candidate) => candidate.uid === uid && candidate.alive);
  if (!enemy) return;
  run.combat.targetUid = uid;
  render();
}

function handleStartRun() {
  const seed = (els.seedInput.value || '1').trim() || '1';
  const expert = els.expertToggle.checked;
  run = createRun(seed, { expert });
  deckMode = null;
  render();
}

function handleEndTurn() {
  if (!run || run.screen !== 'combat' || !run.combat || run.combat.phase !== 'player') return;
  const result = endTurn(run);
  if (!result.ok) showToast(errorMessage(result.error));
  render();
}

function bindUi() {
  els.startRun.addEventListener('click', handleStartRun);
  els.seedInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') handleStartRun();
  });
  els.endTurn.addEventListener('click', handleEndTurn);
  els.deckButton.addEventListener('click', () => {
    if (!run) return;
    deckMode = 'view';
    renderDeckOverlay();
  });
  els.deckClose.addEventListener('click', () => {
    deckMode = null;
    renderDeckOverlay();
  });
  els.deckOverlay.addEventListener('click', (event) => {
    if (event.target === els.deckOverlay) {
      deckMode = null;
      renderDeckOverlay();
    }
  });
  els.deckGrid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-upgrade-uid]');
    if (!button || deckMode !== 'upgrade' || !run) return;
    const result = restUpgrade(run, button.dataset.upgradeUid);
    if (!result.ok) {
      showToast(errorMessage(result.error));
      return;
    }
    deckMode = null;
    render();
  });
  els.enemyPlates.addEventListener('click', (event) => {
    const plate = event.target.closest('[data-enemy]');
    if (plate) handleEnemyClick(plate.dataset.enemy);
  });
  els.overlayPanel.addEventListener('click', (event) => {
    const mapButton = event.target.closest('[data-node]');
    if (mapButton) {
      const result = chooseNode(run, mapButton.dataset.node);
      if (!result.ok) showToast(errorMessage(result.error));
      render();
      return;
    }
    const rewardCard = event.target.closest('[data-reward-index]');
    if (rewardCard) {
      const result = finishReward(run, Number(rewardCard.dataset.rewardIndex));
      if (!result.ok) showToast(errorMessage(result.error));
      render();
      return;
    }
    if (event.target.closest('#skip-reward')) {
      finishReward(run, 'skip');
      render();
      return;
    }
    if (event.target.closest('#rest-heal')) {
      restHeal(run);
      render();
      return;
    }
    if (event.target.closest('#rest-upgrade')) {
      deckMode = 'upgrade';
      renderDeckOverlay();
      return;
    }
    if (event.target.closest('#treasure-continue')) {
      treasureContinue(run);
      render();
      return;
    }
    if (event.target.closest('#return-title')) {
      run = null;
      deckMode = null;
      render();
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === 'Escape') {
      if (deckMode) {
        deckMode = null;
        renderDeckOverlay();
      }
      return;
    }
    if ((event.key === 'e' || event.key === 'E') && !event.ctrlKey && !event.metaKey) {
      if (run?.screen === 'combat' && run.combat?.phase === 'player') {
        event.preventDefault();
        handleEndTurn();
      }
    }
  });
}

function makeSnapshot() {
  if (!run) return null;
  return JSON.parse(JSON.stringify(run));
}

function handDetails() {
  if (!run?.combat) return [];
  return run.combat.hand.map((card) => {
    const def = cardDef(card);
    return {
      uid: card.uid,
      id: card.id,
      name: cardName(card),
      cost: cardCost(card),
      type: def.type,
      rarity: def.rarity,
      target: def.target,
      upgraded: !!card.upgraded,
      text: def.text(!!card.upgraded),
      screen: scene.getCardScreenPoints().find((point) => point.uid === card.uid) || null
    };
  });
}

function catalog() {
  return {
    statuses: STATUS_INFO,
    relics: Object.values(RELICS).map((relic) => ({ ...relic })),
    note: 'Card text is returned by getHand(); enemy intents are in getState().combat.enemies[].intent.text.'
  };
}

window.__CINDER__ = {
  engine: 'playcanvas',
  version: '0.1.0',
  getState: makeSnapshot,
  getSceneInfo: () => scene.getDebugInfo(),
  getCardScreenPoints: () => scene.getCardScreenPoints(),
  getEnemyScreenPoints: () => scene.getEnemyScreenPoints(),
  getHand: handDetails,
  getCatalog: catalog,
  startRun(seed = '1', expert = true) {
    run = createRun(String(seed), { expert });
    deckMode = null;
    render();
    return makeSnapshot();
  },
  chooseNode(nodeId) {
    if (!run) return { ok: false, error: 'no_run' };
    const result = chooseNode(run, nodeId);
    if (result.ok) render();
    return result;
  },
  playCard(uid, targetUid = null) {
    if (!run) return { ok: false, error: 'no_run' };
    const target = targetUid || currentTarget(run)?.uid || null;
    const result = playCard(run, uid, target);
    if (result.ok) render();
    return result;
  },
  endTurn() {
    if (!run) return { ok: false, error: 'no_run' };
    const result = endTurn(run);
    if (result.ok) render();
    return result;
  },
  chooseReward(choice) {
    if (!run) return { ok: false, error: 'no_run' };
    const result = finishReward(run, choice);
    if (result.ok) render();
    return result;
  },
  restHeal() {
    if (!run) return { ok: false, error: 'no_run' };
    const result = restHeal(run);
    if (result.ok) render();
    return result;
  },
  restUpgrade(uid) {
    if (!run) return { ok: false, error: 'no_run' };
    const result = restUpgrade(run, uid);
    if (result.ok) render();
    return result;
  },
  treasureContinue() {
    if (!run) return { ok: false, error: 'no_run' };
    const result = treasureContinue(run);
    if (result.ok) render();
    return result;
  },
  setTarget(uid) {
    if (!run?.combat) return { ok: false, error: 'no_combat' };
    const enemy = run.combat.enemies.find((candidate) => candidate.uid === uid && candidate.alive);
    if (!enemy) return { ok: false, error: 'invalid_target' };
    run.combat.targetUid = uid;
    render();
    return { ok: true };
  },
  returnToTitle() {
    run = null;
    deckMode = null;
    render();
  }
};

bindUi();
render();
scene.onFrame = () => updateEnemyPlatePositions();
window.__GAME_READY__ = true;
requestAnimationFrame(() => {
  const boot = $('#boot-screen');
  if (!boot) return;
  boot.classList.add('fade');
  setTimeout(() => boot.remove(), 650);
});
