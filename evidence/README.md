# evidence/

本目录保存本单竞标阶段可复跑的验证原始输出，不包含外部数据或凭据。

| 文件 | 生成命令 | 内容 |
| --- | --- | --- |
| `core-tests.txt` | `npm test` | 19 个 Node 无头核心测试的完整输出（19 pass / 0 fail） |
| `build.txt` | `npm run build` | Vite 8.4.6 构建输出 |
| `verify.txt` | `npm run verify` | test + build + e2e 串联输出 |
| `e2e.txt` | `npm run test:e2e` | Chromium 真实点击 + seed 1 整局回放；`byteIdenticalToNode: true`、consoleErrors 0 |
| `full-run-seed1.txt` | `npm run smoke` | seed 1 / expert 完整牌局冒烟摘要 |
| `seed-sweep-expert.json` | `node tools/seed-sweep.mjs 100 --start=1` | 100 个 expert 种子的参考机器人结果 |
| `seed-sweep-normal.json` | `node tools/seed-sweep.mjs 100 --start=1 --normal` | 100 个 normal 种子的参考机器人结果 |
| `env.txt` | 版本探测脚本 | Windows/Node/npm/PlayCanvas/Vite/playwright-core/Chromium 版本 |
| `screenshot-sha256.txt` | `Get-FileHash` / `sha256sum` | 5 张截图的 SHA-256 |

重新运行全部检查：

```bash
npm ci
npm test
npm run build
npm run test:e2e
npm run smoke
```

注意：浏览器 E2E 需要本机 Chromium/Chrome/Edge；可用 `CHROME_PATH` 指定。`docs/screenshots/` 会在 E2E 运行时重新生成。
