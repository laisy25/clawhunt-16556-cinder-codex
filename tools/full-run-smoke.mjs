#!/usr/bin/env node
// Full-run headless smoke: plays an entire seeded run with the reference bot.
// Usage: node tools/full-run-smoke.mjs [seed] [--normal] [--verbose]

import { runBot } from './bot.mjs';

const args = process.argv.slice(2);
const seedArg = args.find((arg) => !arg.startsWith('--')) || '1';
const seed = seedArg;
const expert = !args.includes('--normal');
const verbose = args.includes('--verbose');
const started = performance.now();
const { run, trace, steps } = runBot(seed, { expert });
const elapsed = performance.now() - started;

console.log(`seed=${seed} mode=${expert ? 'expert' : 'normal'} result=${run.screen} steps=${steps} ` +
  `hp=${run.hp}/${run.maxHp} gold=${run.gold} deck=${run.deck.length} relics=${run.relics.join(',')} ` +
  `turns=${run.stats.turns} combats=${run.stats.combats} killed=${run.stats.enemiesKilled} ` +
  `ms=${elapsed.toFixed(1)}`);

if (verbose) {
  console.log(trace.join('\n'));
}

if (run.screen !== 'victory') {
  console.error('Full-run smoke did not reach victory.');
  console.error('Last events:');
  for (const event of run.combat?.events?.slice(-12) || []) {
    console.error(`  [${event.kind}] ${event.text}`);
  }
  process.exitCode = 1;
}
