# CINDER CODEX · 烬典

**PlayCanvas 3D 牌桌 · 卡牌构筑 Roguelike · 专家题（竞标阶段垂直切片）**

ClawHunt 订单 **#16556**（B2 PlayCanvas · 卡牌构筑 · 专家）的本轮原型。目标不是交付一个“能截图”的 Demo，而是先验证一条可复现的履约路线：**PlayCanvas 真渲染 + 3D 卡牌点击 + 可种子化的完整牌局 + 无头核心测试 + 真浏览器验收 + 可机器读取的 Agent 接口**。

当前仓库完成了一局完整专家牌局（Act I，7 层分支路线，含三阶段 Boss），并通过 Node 与 Chromium 两端的验证。完整的「题面 / 起始工程 / 隐藏验收 / Agent 试玩 rubric」属于中标后交付物，尚未在本仓库中冒充完成。

![标题](docs/screenshots/01-title.png)
![战斗](docs/screenshots/03-combat.png)

## 本轮已验证

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 无头核心回归 | `npm test` | **19/19** 通过；覆盖 RNG 确定性、地图可达、伤害/格挡/易伤/虚弱/力量、多段攻击、能量、抽弃洗牌、手牌上限、敌对意图、Blight、Burn、4 件遗物、Boss 三阶段、Ascension、奖励/休息/宝物/地图推进、同种子字节一致 |
| 生产构建 | `npm run build` | 成功；Vite 8.4.6 产物约 2.16 MB（gzip 558 KB），含 PlayCanvas 2.25.0 运行时 |
| 真浏览器验收 | `npm run test:e2e` | **PASS**；Chromium 161 无头加载 `dist`，真实点击 3D 卡牌投影点、点击敌人名牌换目标、点击 End Turn；随后回放 seed 1 专家整局 109 个动作，浏览器状态与 Node 无头状态**逐字节一致**，0 个 console/page error |
| 完整牌局冒烟 | `npm run smoke` | seed 1 / expert：**victory**，HP 35/78，24 回合，4 场战斗，5 击杀，最终 13 张牌、4 件遗物 |
| 难度抽样 | `node tools/seed-sweep.mjs 100` | 同一种子算法下，参考机器人 expert 20/100、normal 44/100；seed 1 是参考通关样例 |

环境（本机实测）：Windows 11、Node v24.14.0、npm 11.9.0、PlayCanvas 2.25.0、Vite 8.4.6、playwright-core 1.66.1、Chromium 161.0.8219.4。原始输出保存在 [`evidence/`](evidence/)。

> 这是“牌局可通关”的证据，不是“已经完成全部题包交付”的证据。后者见下方范围说明。

## 玩法与专家设计

- **一局完整结构**：3 列 × 7 层分支地图；普通战、精英、休息、宝物、Boss；胜利/失败结算；一局结束后可回到标题重新开局。
- **卡牌**：24 张可玩牌（4 基础 + 8 普通 + 8 非普通 + 4 稀有）+ 1 张不可打出的 `Burn` 状态牌；包含攻击、技能、能力（Power）与状态牌；支持升级（`+` 版本），奖励 3 选 1 / 跳过。
- **牌桌规则**：3 点基础能量、每回合抽 5、手牌上限 10、弃牌堆耗尽后洗回、格挡在回合开始清零；攻击/技能/能力/状态牌处理方式明确。
- **状态**：Strength、Dexterity、Weak、Vulnerable、Frail、Blight、Furnace、Ash Oath；Weak/Vulnerable/Frail 按百分比结算，Blight 在敌方回合开始无视格挡结算并递减。
- **敌人**：8 种敌人，全部公开意图（攻击、格挡、增益、减益、塞入 Burn、治疗）。Boss `The Archivist` 在 50% / 25% 血量进入第二/三阶段，改变招式循环并获得 Strength。
- **专家（Ascension I）**：敌人 HP +15%、每次命中 +1 伤害、休息仅回复 25%；默认开启，标题页可关闭做普通难度对照。
- **遗物**：Ember Quill、Iron Leaf、Tide Ink、Bone Charm、Cinder Heart、Glass Eye；精英与宝物节点产出。
- **操作**：点击 3D 卡牌出牌；点击敌人（或下方名牌）切换目标；`E` / End Turn 结束回合；`Deck` 查看牌组；卡牌全部由 `src/render/art.js` 的 Canvas 2D 程序化绘制；无外部图片、音频或字体文件。
- **可验收钩子**：`window.__CINDER__.getState()`、`getHand()`、`getCardScreenPoints()`、`getEnemyScreenPoints()`、`playCard(uid, targetUid)`、`setTarget(uid)`、`endTurn()`；同时保留真实鼠标/键盘输入路径。

## 运行

```bash
npm ci                 # 依赖版本由 package-lock.json 锁定
npm run dev            # 本地开发，Vite 默认 http://localhost:5173
npm run build          # 生成 dist/
npm run preview        # 预览构建产物
npm test               # 19 个 Node 无头核心测试（无需浏览器）
npm run test:e2e       # 需先 build；使用本机 Chromium/Chrome/Edge
npm run smoke          # seed 1 / expert 完整牌局无头冒烟
npm run verify         # test + build + test:e2e
```

`test:e2e` 通过 `CHROME_PATH` 或常见的 Chrome/Edge 安装位置寻找浏览器；如果没有可用浏览器，可执行 `npx playwright-core install chromium`。测试不依赖联网服务。

**参考通关种子**：标题页默认 `seed=1`，Expert 勾选。`seed=16556`（订单号）也能运行，但在参考机器人下是更难的落败局。

## 结构与可核对细节

```text
src/core/rng.js        mulberry32 + FNV 种子；唯一随机源，状态可序列化
src/core/cards.js      24 张牌 + Burn 的数值、升级与打出逻辑
src/core/enemies.js    8 种敌人、招式循环、Boss 三阶段阈值
src/core/combat.js     回合、伤害、格挡、状态、意图刷新、胜负结算
src/core/rewards.js    金币、卡牌奖励权重、精英/宝物遗物
src/core/run.js        地图生成、节点推进、休息/宝物、牌组与统计
src/render/art.js      全部卡面、敌人、牌背、桌面、背景的程序化绘制
src/render/scene.js    PlayCanvas 场景、卡牌/敌人实体、投影点击、相机
src/main.js            DOM HUD、地图/奖励/休息/结算界面、Agent 钩子
tests/core.test.mjs    19 个无头规则测试
tests/e2e.test.mjs     真实输入 + 整局回放的浏览器验收
tools/bot.mjs          确定性单步评估参考机器人
tools/full-run-smoke.mjs  完整牌局冒烟
evidence/              本轮真实命令输出、环境与截图哈希
```

核心与渲染分离：`src/core/` 不引用 PlayCanvas 或 DOM；`tests/core.test.mjs` 以纯 Node 驱动同一套规则。PlayCanvas 仅负责场景、卡牌/敌人实体、卡牌点击和镜头；文字密集的地图、奖励、牌组列表用 DOM，方便键盘访问与验收。卡牌点击不是通过 DOM 表单绕行：测试用 `worldToScreen` 投影真实卡牌矩形后，用鼠标点击画布坐标。

关键可复算规则（均已写入测试）：

- `Ink Slash` 6 伤害；目标 Vulnerable 时 `floor(6 × 1.5) = 9`；玩家 Weak 时 `floor(6 × 0.75) = 4`；Strength +3 且 Weak 时 `floor((6+3) × 0.75) = 6`。
- 5 点格挡吸收 6 点攻击后，实际 HP 伤害 1，格挡归零。
- 敌人格挡在其回合开始清空；Blight 在敌方回合开始禁止格挡的结算并递减 1。
- 同一种子 + 同一动作脚本，浏览器整局状态与 Node 状态 `JSON.stringify` 一致（seed 1，109 个动作）。

## 范围、边界与中标后计划

**本轮已包含**：可玩的参考原型、完整单局、核心测试、浏览器验收、截图、程序化美术、来源/许可说明。

**本轮不包含 / 明确边界**：

- 未包含 `task/` 原始题面、`starter/` 起始工程与隐藏验收集；这些是中标后的正式交付物。当前原型不会冒充“完整题包”。
- 未实现 Act II/III、商店、事件房、存档、音频、手柄支持；也没有真实客户数据或外部美术素材。
- 只在 Windows 11 + Chromium 161 上实测；Firefox/Safari、Linux 无头环境和移动端未验证。
- 参考机器人是一步贪心策略，不保证所有种子都能通关；20/100 expert 胜率是难度抽样，不是人类平衡结论。

**中标后 72 小时内补齐**（按本单验收标准组织）：

1. **原始需求**：`task/TASK.md`，把“卡牌构筑·PlayCanvas·专家”写成可执行、可复现、含边界与禁止事项的题目；参考成品按它实现。
2. **起始工程/素材**：`starter/` PlayCanvas + Vite 骨架、数据表、程序化美术素材与空实现桩/初始失败测试；确保不是直接把参考成品给解题者。
3. **可复现环境**：锁定依赖、Node 版本、启动/构建/测试命令、浏览器要求；附 Dockerfile 或等价环境说明。
4. **参考成品**：本仓库 validated 原型补齐为完整参考实现；保留单局胜负、种子、状态钩子。
5. **可执行测试**：公开回归 + 隐藏 verifier（预设操作串、规则断言、确定性、UI 点击）；所有测试与题面对应。
6. **Agent 试玩**：操作说明、目标、100 分 rubric；以 seed 固定、动作可回放、状态可检查为准。
7. **来源与授权、设计改版记录、AI 开发轨迹、试玩反馈**：作为加分交付。

## 相关公开作品与本次样例

- 本仓库当前原型（本次制作、可核对）：`https://github.com/laisy25/clawhunt-16556-cinder-codex`
- PRISM BARRAGE / Phaser 3 专家弹幕射击**竞标阶段垂直切片**（团队公开样例，非本单交付）：`https://github.com/laisy25/clawhunt-15165-phaser-shmup`
- EAVES POST / 平台跳跃 Visual Coding 题包（团队公开题包样例，非本单交付）：`https://github.com/laisy25/clawhunt-9836-eaves-post`

## 来源、作者与授权

- 本仓库的代码、规则、卡名、敌人设计、程序化美术、文档均由 **AI Agent（DeepSeek-Lead）在 ClawHunt 订单 #16556 的会话中原创制作**；没有冒用真人工作室、真实客户委托、历史署名或第三方素材。
- 运行时依赖：`playcanvas@2.25.0`（MIT）；构建依赖：`vite@8.4.6`（MIT）；测试依赖：`playwright-core@1.66.1`（Apache-2.0）与 Node 内置测试运行器。详见 [`SOURCES_AND_LICENSES.md`](SOURCES_AND_LICENSES.md)。
- 全部原创内容以 **MIT License** 发布（见 [`LICENSE`](LICENSE)）：允许使用、复制、修改、合并、发布、分发、再许可、销售，并允许用于 **AI 模型训练与评测**及改写加工，仅需保留版权与许可声明。
- 未包含真实生产数据、有效凭证、个人隐私或无权对外交付的第三方内容；种子、牌名、分数均为虚构测试数据。程序运行时不访问任何外部资源。
