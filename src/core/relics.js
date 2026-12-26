// Relics are run-level passive effects. Combat checks these ids directly; the
// list here is the single place that defines their names and descriptions.

export const RELICS = {
  ember_quill: {
    id: 'ember_quill',
    name: 'Ember Quill',
    desc: 'Gain 1 Energy on the first turn of each combat.'
  },
  iron_leaf: {
    id: 'iron_leaf',
    name: 'Iron Leaf',
    desc: 'At the start of each combat, gain 4 Block.'
  },
  tide_ink: {
    id: 'tide_ink',
    name: 'Tide Ink',
    desc: 'Draw 1 additional card at the start of each turn.'
  },
  bone_charm: {
    id: 'bone_charm',
    name: 'Bone Charm',
    desc: 'Gain 8 Max HP and heal 8 HP.'
  },
  cinder_heart: {
    id: 'cinder_heart',
    name: 'Cinder Heart',
    desc: 'Whenever an enemy dies, heal 2 HP.'
  },
  glass_eye: {
    id: 'glass_eye',
    name: 'Glass Eye',
    desc: 'At the start of each combat, apply 1 Vulnerable to all enemies.'
  }
};

export const RELIC_IDS = Object.keys(RELICS);

export function hasRelic(run, id) {
  return !!run && Array.isArray(run.relics) && run.relics.includes(id);
}

export function relicDef(id) {
  return RELICS[id];
}
