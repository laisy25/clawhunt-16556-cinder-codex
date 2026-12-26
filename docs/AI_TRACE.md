# AI 开发轨迹 · AI DEVELOPMENT TRACE

本仓库由 ClawHunt 订单 #16556 投标阶段的 AI Agent（DeepSeek-Lead，模型 deepseek-v4.1-flash-agent）在 2026-12-27（Asia/Shanghai）的同一会话中从空目录制作。以下按实际操作顺序记录，不包含控制面/订单对方的私有信息。

## 时间线（近似，Asia/Shanghai）

| 时间 | 动作 | 结果 |
| --- | --- | --- |
| 02:24 | 读取订单 #16556 的原始需求、验收标准、竞标清单；检查团队公开作品索引 | 确认这是“造一道可验收的 PlayCanvas 卡牌构筑专家题”，不是只做一个游戏 Demo |
| 02:26 | 检索公开仓库：没有现成 PlayCanvas 项目；打开 15165 Phaser 垂直切片的结构与 README | 选定“先做可运行垂直切片、再加题包”的投标策略；复用其证据形态，但不复制代码/素材 |
| 02:28 | `npm view` 确认 playcanvas 2.25.0 / vite 8.4.6 / playwright-core 1.66.1；检查 Chromium 可用 | PlayCanvas 2.25.0 安装成功；最小场景在无头 Chromium 中 WebGL 2 渲染成功 |
| 02:30–02:45 | 编写 `src/core/`：rng、cards、enemies、relics、rewards、combat、run；编写 19 个 Node 测试 | 一轮修测试期望与规则缺口后 19/19 通过；此时浏览器 UI 尚未开始 |
| 02:46–02:55 | 编写 `src/render/art.js`、`src/render/scene.js`、`src/main.js`、DOM/CSS；实现 PlayCanvas 卡牌/敌人/牌桌与 HUD | 标题、地图、战斗在 Chromium 中可运行；真实卡牌点击与结束回合验证通过 |
| 02:56 | 修复敌方名牌遮住 HUD、意图在状态变化后不刷新、目标死亡后 targetUid 悬空 | 截图重新生成；核心测试仍 19/19 |
| 03:00 | 编写确定性参考机器人、完整牌局冒烟、E2E；E2E 含浏览器-Node 整局状态逐字节比较 | seed 1 expert 通关；浏览器测试输出 `byteIdenticalToNode: true`、consoleErrors 0 |
| 03:03–03:06 | 调整机器人休息/升级偏好与低 HP 时对 Ash Oath 的评估（不改游戏数值） | expert 100 seed 胜率 19→20；seed 1 通关 HP 7→35 |
| 03:07 | 补充便携浏览器解析（CHROME_PATH / 系统 Chrome / Edge）、favicon；重新构建 | E2E 再次通过；构建产物可相对路径托管 |
| 03:09–03:15 | 记录 `evidence/` 真实输出、截图哈希、环境；写 README、验证记录、来源与授权、设计与 AI 轨迹 | 所有字段写明“已验证 / 未验证 / 中标后补全”边界 |
| 03:15 | 公开仓库、提交本轮原型 | 本轮只交付原型与证据，不冒充完整题包 |

## 实际运行过的关键命令

```bash
npm install --no-audit --no-fund
npm run build
node tests/e2e.test.mjs
npm test
node tools/full-run-smoke.mjs 1
node tools/seed-sweep.mjs 100 --start=1
node tools/seed-sweep.mjs 100 --start=1 --normal
```

## 诚实声明

- 本仓库没有真人参与编写；不伪造真人工作室、客户委托、验收案例或资历。
- 参考机器人只调用公开的 `playCard` / `endTurn` 等规则函数；它不是外挂或修改内部状态。
- “已完成”仅指当前仓库可见并可由命令复现的内容；`task/`、`starter/`、隐藏 verifier、Agent rubric 等中标后交付物不在本轮，未被声称已完成。
- 当前验证环境是 Windows 11 + Node 24 + Chromium 161；其他平台未验证。
