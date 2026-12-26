# 验证记录 · VERIFICATION

本文件记录 2026-12-27（Asia/Shanghai）在 ClawHunt 订单 #16556 竞标阶段对本仓库做的实际验证。所有命令都在项目根目录运行；原始输出在 [`evidence/`](../evidence/)。

## 环境

```text
Windows 11 (win32 10.0.26300)
Node v24.14.0
npm 11.9.0
playcanvas 2.25.0
vite 8.4.6
playwright-core 1.66.1
Chromium 161.0.8219.4 (headless, via playwright-core)
```

`evidence/env.txt` 是生成时的完整记录。浏览器判定使用 `CHROME_PATH`、playwright-core 自带 Chromium 或常见 Chrome/Edge 路径；本例使用 playwright-core 的 Chromium。

## 1. 无头核心回归

命令：

```bash
npm test
```

结果：`tests 19 / pass 19 / fail 0`（见 [`evidence/core-tests.txt`](../evidence/core-tests.txt)）。

19 个测试的标题（与 `tests/core.test.mjs` 一致）：

1. rng: same seed produces identical sequences and different seeds diverge
2. map: 7 rows, three columns except one boss, reachable boss, deterministic per seed
3. cards: Ink Slash, vulnerability, weakness, strength and block are applied exactly
4. multi-hit: strength and vulnerability apply to every hit
5. energy: costs are enforced, 0-cost cards are free, and unplayable status cards are rejected
6. deck: draw, discard, reshuffle and hand limit behave deterministically
7. turn: block absorbs enemy damage, block resets, and enemy intent advances
8. enemy block: it blocks the next attack and resets before the enemy acts
9. blight: ticks at the start of the enemy turn, ignores block and decays by one
10. burn: unplayable in hand, deals 2 at end of turn and then goes to the discard pile
11. relics: Ember Quill, Tide Ink, Iron Leaf and Glass Eye modify the opening turn
12. relics: Cinder Heart heals on kill and Bone Charm raises max HP
13. boss: phase transitions fire at 50% and 25% HP and buff Strength
14. ascension: expert mode scales HP and adds one damage per enemy hit
15. combat victory: reward is generated, card choice adds a card and advances the map
16. reward: skipping keeps the deck unchanged and elite rewards include a relic
17. rest: heal uses 25% at expert and 30% normally; upgrade marks the card
18. treasure: grants a relic and continue advances the map
19. same seed and action script produce byte-identical state

核心层不引用 PlayCanvas、DOM 或浏览器 API；同一套规则可以在 Node 中直接驱动，这是“可执行验收”的基础。

## 2. 生产构建

```bash
npm run build
```

结果：Vite 8.4.6 构建成功，共 1443 个模块；主脚本约 2.16 MB（gzip 约 558 KB）。`base: './'` 让构建产物也能从子路径静态托管。构建记录见 [`evidence/build.txt`](../evidence/build.txt)。

## 3. 真实浏览器验收

```bash
npm run build
npm run test:e2e
```

`tests/e2e.test.mjs` 启动本地静态服务器与 Chromium，执行以下真实操作：

1. 加载构建产物，等待 `window.__GAME_READY__`，确认引擎栏为 `playcanvas`、标题画面可见。
2. 在 DOM 输入 seed `16556`，点击 `Start Run`；确认地图画面、3 个可行节点。
3. 点击地图节点进入战斗；确认 PlayCanvas 场景中的卡牌实体与敌人实体数量大于 0。
4. 打开/关闭 `Deck` 覆盖层。
5. 通过 `worldToScreen` 投影找到一张可打出的 3D 卡牌，**用真实鼠标在画布上点击其投影中心**；等待 `stats.cardsPlayed` 增加 1。
6. 点击第二个敌人的 DOM 名牌切换 `targetUid`。
7. 点击 `End Turn` 按钮；确认回合 +1、敌方攻击事件进入日志。
8. 重新开始 seed `1` / expert，按参考机器人动作清单（109 个动作）通过 `window.__CINDER__` 钩子回放整局；最终 `victory`、Boss 被击败；浏览器最终状态与 Node 参考机器人状态**逐字节一致**。
9. 另开 seed `1` 前缀，停在首个奖励画面，确认 3 张奖励卡，再用真实 DOM 点击领取；确认牌组长度 +1。
10. 检查全程无 console error / page error。

输出摘要：

```json
{
  "clickTest": {"seed": "16556", "playedCard": "Margin Guard", "turnAfterEnd": 2, "targetEnemy": "e1"},
  "fullRun": {"seed": "1", "mode": "expert", "actions": 109, "screen": "victory", "hp": 35, "deck": 13, "turns": 24, "cardsPlayed": 76, "bossDefeated": true, "byteIdenticalToNode": true},
  "consoleErrors": 0
}
```

完整输出见 [`evidence/e2e.txt`](../evidence/e2e.txt)。浏览器测试会在 `docs/screenshots/` 重新生成 5 张截图；脚本结束时逐字节比较 Node 与浏览器的整局状态，而不是只检查 UI 文案。

## 4. 完整牌局冒烟（无头）

```bash
npm run smoke        # 等价于 node tools/full-run-smoke.mjs 1
```

输出：

```text
seed=1 mode=expert result=victory steps=37 hp=35/78 gold=74 deck=13 relics=ember_quill,glass_eye,bone_charm,tide_ink turns=24 combats=4 killed=5 ms=38.3
```

参考机器人（`tools/bot.mjs`）的策略：对每张可打出的牌、每个合法目标做一份状态克隆，试打后用“敌方剩余 HP/格挡、玩家 HP、当回合未格挡伤害、状态、手牌/能量”的评估函数打分，选最高者；如果没有正收益就结束回合。它可以读到全部公开状态，但仍然只走与玩家相同的 `playCard` / `endTurn` 路径。它不是搜索求解器，也不是平衡结论。

## 5. 难度抽样

```bash
node tools/seed-sweep.mjs 100 --start=1         # expert
node tools/seed-sweep.mjs 100 --start=1 --normal
```

结果：

```json
{"mode":"expert","seeds":100,"wins":20,"firstWin":{"seed":1,"hp":35,"turns":24,"deck":13}}
{"mode":"normal","seeds":100,"wins":44,"firstWin":{"seed":3,"hp":41,"turns":28,"deck":14}}
```

结论仅限“参考机器人在 100 个种子上可通关若干局，seed 1 有可复现的 expert 通关”。不能据此推断人类玩家胜率，也不声称所有种子可通关。两位代码里的 `Ascension` 差异（HP ×1.15、每击 +1、休息 25%）由对应测试验证。

## 6. 确定性

- 唯一随机源是 run 上的 `rngState`（FNV 种子 + mulberry32）；核心不使用 `Math.random` 或时间。
- 同一 seed、同一动作脚本下，核心测试比较 `JSON.stringify(run)`；浏览器 E2E 再比较浏览器与 Node 的整局序列化结果。
- 奖励、地图、敌人 HP、洗牌顺序都由 run 级 RNG 串行消费；因此任何一步动作不同都会改变后续结果，可作为回放验收依据。
- 浏览器动画（粒子、镜头缓动）只读状态，不消耗核心 RNG。

## 7. 截图与哈希

`docs/screenshots/` 由 E2E 生成；文件 SHA-256 见 [`evidence/screenshot-sha256.txt`](../evidence/screenshot-sha256.txt)。五张截图分别是：

- `01-title.png`：标题、seed 输入、Expert 开关、PlayCanvas 卡背牌扇
- `02-map.png`：七层分支路线与可达节点
- `03-combat.png`：回合 2 的战斗牌桌（敌方意图、3D 手牌、牌堆计数）
- `04-victory.png`：seed 1 专家整局胜利结算
- `05-reward.png`：三选一奖励卡、金币与跳过按钮

## 8. 本轮未验证

- Firefox、Safari、移动端浏览器、Linux 无头环境。
- 人类试玩的主观难度与手感（当前只有参考机器人和自动化输入）。
- 长时间运行、存档/读档、Act II/III、商店/事件房（尚未实现）。
- 题包级隐藏 verifier、起始工程与 Agent 试玩 rubric（中标后交付物，见 README 的交付计划）。
