# 🎮 俄羅斯方塊 Tetris

霓虹 cyberpunk 風格的單檔案網頁 Tetris — 一個 `index.html` 就是整個遊戲，無外部資源、無後端依賴。

## 🕹️ 線上玩

**https://kcy3309.github.io/tetris/**

或下载本仓库的 `index.html` 直接用浏览器打开（file:// 亦可完整游玩）。

## 游戏模式

| 模式 | 说明 |
|---|---|
| 🎮 经典模式 | 传统 Tetris：SRS 旋转、Hold、7-bag、T-Spin、Combo/B2B 计分、等级加速 |
| 👾 Boss Rush | 连续挑战各层 Boss，垃圾攻击机制 |
| ⚔️ 双人对战 | 本地同屏对战，按键可自定义，消行攻击对手 |
| 🤖 对战 COM | 5 级 AI 对手（启发式评分引擎），独立战绩记录 |
| 🌐 线上对战 | 经 WebSocket 中继服务器跨设备对战（需双方在同一 Tailscale 网络） |
| ⏱️ Time Attack | 40 行冲刺计时赛，最佳时间记录 |
| 🧘 禅模式 | 无压放松：固定慢速、不会结束（顶溢时"潮水重置"）、BGM 自动放慢 |
| 🧩 解谜挑战 | 12 关卡：预设棋盘 + 指定方块序列、无法 Hold、逐关解锁（全部关卡经求解器验证可解） |

## 🌐 线上对战说明

线上对战采用**纯中继架构**：服务器只转发 JSON 事件（锁定位置、攻击、垃圾上升、KO、再战、ping），双方各自权威模拟自己的棋盘，对手画面为事件驱动的镜像板。房主产生随机种子（mulberry32），双方共用同一条序列 → 方块顺序完全一致（公平）。

- 中继服务器源码与部署方式见 [`relay-server/`](relay-server/)（含 fnOS NAS Docker 部署说明）
- 游戏内「中继位址」可自定义（localStorage 记忆），默认 `ws://100.104.78.99:5678`
- 断线判胜、同房重新加入、双方确认后自动换种子再战、RTT 显示

### ⚠️ HTTPS 页面限制

浏览器安全策略禁止 HTTPS 页面连接 `ws://`（非加密 WebSocket）。因此：

- 从本 GitHub Pages（HTTPS）游玩时，**线上对战不可用**（游戏内会显示提示）
- 单机模式、本地双人、COM 全部正常
- 要玩线上对战，请通过 NAS 的 HTTP 地址或本地文件打开游戏

## 操作

- **P1**：`A/D` 移动 · `W` 旋转 · `S` 软降 · `Space` 硬降 · `Q` Hold
- **P2**：方向键移动/旋转 · `Enter` 硬降 · 右Shift Hold
- `P` 暂停 · `R` 重来 · `M` 静音（音效+BGM）· `Esc` 选单
- 以上按键皆可在「按键设定」自定义

## 技术

- 单一 HTML 文件：Canvas 渲染 + Web Audio API 合成音效与 BGM（Korobeiniki 编曲，lookahead scheduler）
- 记录保存于 localStorage（最高分、各模式战绩、按键设定）
- 无构建步骤、无依赖、无追踪

## 目录结构

```
index.html          # 整个游戏
relay-server/       # 线上对战中继服务器
  server.js         #   WebSocket 中继（Node + ws）
  Dockerfile        #   容器建置
  package.json
  部署说明.md        #   fnOS NAS 部署步骤
```
