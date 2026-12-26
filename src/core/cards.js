// Card catalogue. Card play receives an `api` object implemented by combat.js.
// Definitions are code, instances are plain JSON ({uid,id,upgraded}), so the
// whole run state stays serialisable for deterministic snapshots.

export const CARDS = {
  // ---------- Basic cards ----------
  ink_slash: {
    id: 'ink_slash',
    name: 'Ink Slash',
    type: 'attack',
    rarity: 'basic',
    cost: 1,
    target: 'enemy',
    text: (u) => `Deal ${u ? 9 : 6} damage.`,
    play: (api, u) => api.damage(api.target, u ? 9 : 6)
  },
  margin_guard: {
    id: 'margin_guard',
    name: 'Margin Guard',
    type: 'skill',
    rarity: 'basic',
    cost: 1,
    target: 'self',
    text: (u) => `Gain ${u ? 8 : 5} Block.`,
    play: (api, u) => api.block(u ? 8 : 5)
  },
  read: {
    id: 'read',
    name: 'Read',
    type: 'skill',
    rarity: 'basic',
    cost: 1,
    target: 'self',
    text: (u) => `Draw ${u ? 3 : 2} cards.`,
    play: (api, u) => api.draw(u ? 3 : 2)
  },
  spark: {
    id: 'spark',
    name: 'Cinder Spark',
    type: 'attack',
    rarity: 'basic',
    cost: 0,
    target: 'enemy',
    text: (u) => `Deal ${u ? 5 : 3} damage.`,
    play: (api, u) => api.damage(api.target, u ? 5 : 3)
  },

  // ---------- Common cards ----------
  twin_fang: {
    id: 'twin_fang',
    name: 'Twin Fang',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    text: (u) => `Deal ${u ? 4 : 3} damage twice.`,
    play: (api, u) => api.damage(api.target, u ? 4 : 3, 2)
  },
  ash_veil: {
    id: 'ash_veil',
    name: 'Ash Veil',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    text: (u) => `Gain ${u ? 10 : 7} Block.`,
    play: (api, u) => api.block(u ? 10 : 7)
  },
  brand: {
    id: 'brand',
    name: 'Brand',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    text: (u) => `Apply ${u ? 3 : 2} Vulnerable.`,
    play: (api, u) => api.apply(api.target, 'vulnerable', u ? 3 : 2)
  },
  siphon: {
    id: 'siphon',
    name: 'Siphon',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    text: (u) => `Deal ${u ? 9 : 7} damage. Gain ${u ? 4 : 3} Block.`,
    play: (api, u) => {
      api.damage(api.target, u ? 9 : 7);
      api.block(u ? 4 : 3);
    }
  },
  quick_notes: {
    id: 'quick_notes',
    name: 'Quick Notes',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    target: 'self',
    exhaust: true,
    text: (u) => `Draw ${u ? 2 : 1} card${u ? 's' : ''}. Exhaust.`,
    play: (api, u) => api.draw(u ? 2 : 1)
  },
  verdict: {
    id: 'verdict',
    name: 'Verdict',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    text: (u) => `Deal ${u ? 18 : 14} damage.`,
    play: (api, u) => api.damage(api.target, u ? 18 : 14)
  },
  blight_ink: {
    id: 'blight_ink',
    name: 'Blight Ink',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    text: (u) => `Apply ${u ? 6 : 4} Blight.`,
    play: (api, u) => api.apply(api.target, 'blight', u ? 6 : 4)
  },
  cinder_barrier: {
    id: 'cinder_barrier',
    name: 'Cinder Barrier',
    type: 'skill',
    rarity: 'common',
    cost: 2,
    target: 'self',
    text: (u) => `Gain ${u ? 16 : 12} Block.`,
    play: (api, u) => api.block(u ? 16 : 12)
  },

  // ---------- Uncommon cards ----------
  ember_flurry: {
    id: 'ember_flurry',
    name: 'Ember Flurry',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    text: (u) => `Deal ${u ? 4 : 3} damage three times.`,
    play: (api, u) => api.damage(api.target, u ? 4 : 3, 3)
  },
  riptide: {
    id: 'riptide',
    name: 'Riptide',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'enemy',
    text: (u) => `Deal ${u ? 12 : 9} damage. Apply ${u ? 3 : 2} Weak.`,
    play: (api, u) => {
      api.damage(api.target, u ? 12 : 9);
      api.apply(api.target, 'weak', u ? 3 : 2);
    }
  },
  sanctum: {
    id: 'sanctum',
    name: 'Sanctum',
    type: 'skill',
    rarity: 'uncommon',
    cost: 2,
    target: 'self',
    text: (u) => `Gain ${u ? 15 : 12} Block. Draw ${u ? 2 : 1} card${u ? 's' : ''}.`,
    play: (api, u) => {
      api.block(u ? 15 : 12);
      api.draw(u ? 2 : 1);
    }
  },
  catalyze: {
    id: 'catalyze',
    name: 'Catalyze',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    upgradeCost: 0,
    target: 'enemy',
    text: () => 'Double the target\'s Blight.',
    play: (api) => api.doubleBlight(api.target)
  },
  overload: {
    id: 'overload',
    name: 'Overload',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    exhaust: true,
    text: (u) => `Lose ${u ? 2 : 3} HP. Gain 2 Energy. Exhaust.`,
    play: (api, u) => {
      api.loseHp(u ? 2 : 3);
      api.energy(2);
    }
  },
  bulwark: {
    id: 'bulwark',
    name: 'Bulwark',
    type: 'skill',
    rarity: 'uncommon',
    cost: 2,
    target: 'self',
    text: (u) => `Gain ${u ? 4 : 3} Block for each other card in your hand.`,
    play: (api, u) => api.block(api.handSize * (u ? 4 : 3))
  },
  reapers_tax: {
    id: 'reapers_tax',
    name: 'Reaper\'s Tax',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'all_enemies',
    text: (u) => `Deal ${u ? 7 : 5} damage to ALL enemies. Heal ${u ? 3 : 2} HP.`,
    play: (api, u) => {
      api.damageAll(u ? 7 : 5);
      api.heal(u ? 3 : 2);
    }
  },
  furnace: {
    id: 'furnace',
    name: 'Furnace',
    type: 'power',
    rarity: 'uncommon',
    cost: 2,
    upgradeCost: 1,
    target: 'self',
    text: () => 'At the start of your turn, gain 1 Strength.',
    play: (api) => api.playerStatus('furnace', 1)
  },

  // ---------- Rare cards ----------
  inferno: {
    id: 'inferno',
    name: 'Inferno',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    target: 'all_enemies',
    text: (u) => `Deal ${u ? 11 : 8} damage to ALL enemies. Apply ${u ? 3 : 2} Blight to ALL enemies.`,
    play: (api, u) => {
      api.damageAll(u ? 11 : 8);
      api.applyAll('blight', u ? 3 : 2);
    }
  },
  oath: {
    id: 'oath',
    name: 'Ash Oath',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    upgradeCost: 1,
    target: 'self',
    text: () => 'At the start of your turn, gain 1 Energy and lose 2 HP.',
    play: (api) => api.playerStatus('oath', 1)
  },
  final_judgment: {
    id: 'final_judgment',
    name: 'Final Judgment',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    target: 'enemy',
    text: (u) => `Deal ${u ? 4 : 3} damage for each Blight on the target.`,
    play: (api, u) => {
      const blight = api.target.statuses.blight || 0;
      if (blight > 0) api.damage(api.target, blight * (u ? 4 : 3));
    }
  },
  phoenix_page: {
    id: 'phoenix_page',
    name: 'Phoenix Page',
    type: 'skill',
    rarity: 'rare',
    cost: 2,
    target: 'self',
    exhaust: true,
    text: (u) => `Heal ${u ? 9 : 6} HP. Gain ${u ? 3 : 2} Strength. Exhaust.`,
    play: (api, u) => {
      api.heal(u ? 9 : 6);
      api.playerStatus('strength', u ? 3 : 2);
    }
  },

  // ---------- Status cards ----------
  burn: {
    id: 'burn',
    name: 'Burn',
    type: 'status',
    rarity: 'status',
    cost: -1,
    target: 'none',
    text: () => 'Unplayable. At the end of your turn, if this is in your hand, take 2 damage.',
    play: () => {}
  }
};

export const CARD_TYPES = ['attack', 'skill', 'power', 'status'];
export const RARITIES = ['basic', 'common', 'uncommon', 'rare', 'status'];

export function cardDef(cardOrId) {
  const id = typeof cardOrId === 'string' ? cardOrId : cardOrId.id;
  const def = CARDS[id];
  if (!def) throw new Error(`Unknown card: ${id}`);
  return def;
}

export function cardCost(card) {
  const def = cardDef(card);
  if (card.upgraded && def.upgradeCost !== undefined) return def.upgradeCost;
  return def.cost;
}

export function cardText(card) {
  return cardDef(card).text(!!card.upgraded);
}

export function cardName(card) {
  const def = cardDef(card);
  return def.name + (card.upgraded ? '+' : '');
}

export function isExhaustCard(card) {
  const def = cardDef(card);
  return !!def.exhaust || def.type === 'power';
}

export function makeCard(id, upgraded = false, uid = null) {
  cardDef(id);
  return { uid, id, upgraded: !!upgraded };
}

export const REWARD_POOL = Object.values(CARDS)
  .filter((c) => ['common', 'uncommon', 'rare'].includes(c.rarity))
  .map((c) => c.id);

export const CARDS_BY_RARITY = {
  common: REWARD_POOL.filter((id) => CARDS[id].rarity === 'common'),
  uncommon: REWARD_POOL.filter((id) => CARDS[id].rarity === 'uncommon'),
  rare: REWARD_POOL.filter((id) => CARDS[id].rarity === 'rare')
};

export const STARTER_DECK = [
  ['ink_slash', false],
  ['ink_slash', false],
  ['ink_slash', false],
  ['ink_slash', false],
  ['margin_guard', false],
  ['margin_guard', false],
  ['margin_guard', false],
  ['margin_guard', false],
  ['read', false],
  ['spark', false]
];

export const STATUS_INFO = {
  strength: {
    name: 'Strength',
    short: 'STR',
    desc: 'Attacks deal this much extra damage per hit.'
  },
  dexterity: {
    name: 'Dexterity',
    short: 'DEX',
    desc: 'Block cards grant this much extra Block.'
  },
  weak: {
    name: 'Weak',
    short: 'WEAK',
    desc: 'Deal 25% less attack damage.'
  },
  vulnerable: {
    name: 'Vulnerable',
    short: 'VULN',
    desc: 'Take 50% more attack damage.'
  },
  frail: {
    name: 'Frail',
    short: 'FRAIL',
    desc: 'Gain 25% less Block.'
  },
  blight: {
    name: 'Blight',
    short: 'BLIGHT',
    desc: 'At the start of its turn, take this much damage, then reduce by 1.'
  },
  furnace: {
    name: 'Furnace',
    short: 'FURNACE',
    desc: 'At the start of your turn, gain this much Strength.'
  },
  oath: {
    name: 'Ash Oath',
    short: 'OATH',
    desc: 'At the start of your turn, gain this much Energy and lose 2 HP per stack.'
  }
};

export const COMBAT_STATUS_KEYS = ['weak', 'vulnerable', 'frail', 'blight'];
