#!/usr/bin/env node
// Sweep seeds to see how the reference bot fares at both difficulties.
// Usage: node tools/seed-sweep.mjs [count] [--normal]

import { runBot } from './bot.mjs';

const args = process.argv.slice(2);
const count = Number(args.find((arg) => !arg.startsWith('--')) || 100);
const expert = !args.includes('--normal');
const start = Number(args.find((arg) => arg.startsWith('--start='))?.split('=')[1] || 1);
let best = null;
let wins = 0;
for (let i = start; i < start + count; i++) {
  const { run } = runBot(String(i), { expert });
  if (run.screen === 'victory') {
    wins += 1;
    if (!best) best = { seed: i, hp: run.hp, turns: run.stats.turns, deck: run.deck.length };
  }
}
console.log(JSON.stringify({ mode: expert ? 'expert' : 'normal', seeds: count, wins, firstWin: best }));
