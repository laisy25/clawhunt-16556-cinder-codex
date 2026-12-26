// Enemy catalogue and encounter tables.
// A move can combine: attack (per hit), hits, block, buff (self),
// debuff (player), addBurn (to player's discard), heal (self).
// Bosses define phases: each phase has a threshold (fraction of max HP at
// which it begins) and its own move cycle.

export const ENEMIES = {
  cinder_mote: {
    id: 'cinder_mote',
    name: 'Cinder Mote',
    art: 'mote',
    hp: [13, 16],
    moves: [
      { name: 'Flicker', attack: 5 },
      { name: 'Sputter', attack: 3, debuff: { weak: 1 } }
    ]
  },
  margin_sentry: {
    id: 'margin_sentry',
    name: 'Margin Sentry',
    art: 'sentry',
    hp: [24, 28],
    moves: [
      { name: 'Cleave', attack: 8 },
      { name: 'Brace', block: 8 },
      { name: 'Sweep', attack: 4, hits: 2 }
    ]
  },
  gilt_hunter: {
    id: 'gilt_hunter',
    name: 'Gilt Hunter',
    art: 'hunter',
    hp: [21, 25],
    moves: [
      { name: 'Flurry', attack: 3, hits: 2 },
      { name: 'Mark', debuff: { vulnerable: 2 } },
      { name: 'Lance', attack: 9 }
    ]
  },
  blight_leech: {
    id: 'blight_leech',
    name: 'Blight Leech',
    art: 'leech',
    hp: [18, 21],
    moves: [
      { name: 'Spit', attack: 4, debuff: { blight: 2 } },
      { name: 'Drain', attack: 5, heal: 3 }
    ]
  },
  page_wraith: {
    id: 'page_wraith',
    name: 'Page Wraith',
    art: 'wraith',
    hp: [16, 19],
    moves: [
      { name: 'Tatter', attack: 4, addBurn: 1 },
      { name: 'Wail', attack: 2, debuff: { frail: 2 } }
    ]
  },
  ash_warden: {
    id: 'ash_warden',
    name: 'Ash Warden',
    art: 'warden',
    hp: [46, 52],
    elite: true,
    moves: [
      { name: 'Axe', attack: 9 },
      { name: 'Fortify', block: 12, buff: { strength: 1 } },
      { name: 'Sweep', attack: 4, hits: 3 }
    ]
  },
  quire_golem: {
    id: 'quire_golem',
    name: 'Quire Golem',
    art: 'golem',
    hp: [48, 54],
    elite: true,
    moves: [
      { name: 'Slam', attack: 11 },
      { name: 'Shell', block: 14 },
      { name: 'Paper Cut', attack: 3, hits: 4 },
      { name: 'Bind', block: 8, buff: { strength: 1 } }
    ]
  },
  the_archivist: {
    id: 'the_archivist',
    name: 'The Archivist',
    art: 'archivist',
    hp: [82, 88],
    boss: true,
    phases: [
      {
        threshold: 1,
        moves: [
          { name: 'Inkfall', attack: 7, addBurn: 1 },
          { name: 'Appraise', block: 8, buff: { strength: 1 } },
          { name: 'Sever', attack: 3, hits: 2, debuff: { vulnerable: 1 } }
        ]
      },
      {
        threshold: 0.5,
        buff: { strength: 2 },
        moves: [
          { name: 'Erasure', attack: 10, debuff: { weak: 1 } },
          { name: 'Lamination', block: 14, buff: { strength: 1 } },
          { name: 'Ink Storm', attack: 5, hits: 3 }
        ]
      },
      {
        threshold: 0.25,
        buff: { strength: 2 },
        moves: [
          { name: 'Oblivion', attack: 12, debuff: { frail: 2 } },
          { name: 'Black Tide', attack: 6, hits: 3 },
          { name: 'Last Edit', attack: 8, addBurn: 2 }
        ]
      }
    ]
  }
};

export const ENCOUNTERS = {
  normal: {
    early: [
      ['cinder_mote', 'cinder_mote'],
      ['cinder_mote', 'margin_sentry'],
      ['cinder_mote', 'page_wraith']
    ],
    mid: [
      ['margin_sentry', 'gilt_hunter'],
      ['blight_leech', 'cinder_mote'],
      ['page_wraith', 'margin_sentry']
    ],
    late: [
      ['gilt_hunter', 'blight_leech'],
      ['margin_sentry', 'page_wraith'],
      ['gilt_hunter', 'cinder_mote']
    ]
  },
  elite: [
    ['ash_warden'],
    ['quire_golem'],
    ['ash_warden', 'cinder_mote']
  ],
  boss: [['the_archivist']]
};

export function enemyDef(id) {
  const def = ENEMIES[id];
  if (!def) throw new Error(`Unknown enemy: ${id}`);
  return def;
}

export function enemyMoves(enemy) {
  const def = enemyDef(enemy.id);
  if (def.phases) {
    const phase = def.phases[Math.max(0, (enemy.phase || 1) - 1)];
    return phase.moves;
  }
  return def.moves;
}

export function currentEnemyMove(enemy) {
  const moves = enemyMoves(enemy);
  return moves[(enemy.moveIndex || 0) % moves.length];
}

export function isBoss(id) {
  return !!enemyDef(id).boss;
}
