<a id="dev-top"></a>

# AI GeoGebra 开发、联调与部署文档

> 返回项目介绍：[简体中文 README](README.md) · [English README](README.en.md)

本文档承接原 README 中的**本地开发、PocketBase 联调、生产部署、环境变量、目录与核心模块设计、HTTP 接口说明、常见问题（FAQ）与安全提示**，面向参与开发、测试与部署的贡献者。

---

## 目录

- [1. 本地开发](#1-本地开发)
  - [1.1 环境要求](#11-环境要求)
  - [1.2 安装与启动](#12-安装与启动)
  - [1.3 常用命令与测试矩阵](#13-常用命令与测试矩阵)
  - [1.4 开发环境代理说明](#14-开发环境代理说明)
  - [1.5 PocketBase 本地联调](#15-pocketbase-本地联调)
- [2. 生产部署（腾讯 EdgeOne）](#2-生产部署腾讯-edgeone)
  - [2.1 构建](#21-构建)
  - [2.2 部署步骤](#22-部署步骤)
  - [2.3 平台环境变量](#23-平台环境变量)
  - [2.4 Edge Functions 说明](#24-edge-functions-说明)
- [3. 环境变量](#3-环境变量)
- [4. 目录结构与核心模块设计](#4-目录结构与核心模块设计)
  - [4.1 目录结构](#41-目录结构)
  - [4.2 核心模块说明](#42-核心模块说明)
- [5. HTTP 接口说明](#5-http-接口说明)
- [6. 常见问题（FAQ）](#6-常见问题faq)
- [7. 安全提示](#7-安全提示)

---

## 1. 本地开发

### 1.1 环境要求

- Node.js ≥ 20.19（Vite 7 要求；建议使用当前 LTS）
- npm（项目无 `packageManager` 锁定，直接使用 npm 即可）
- 一个可用的 OpenAI 兼容或 Anthropic LLM 接口
- PocketBase `0.40.4`（登录、云端会话、用量统计与个人供应商加密存储需要）
- 能够访问 `https://www.geogebra.org/`（画板脚本从官方 CDN 动态加载）

### 1.2 安装与启动

```bash
# 1. 安装依赖
npm install

# 2. 准备环境变量
cp .env.example .env
# 编辑 .env，填写 PocketBase 连接配置与 MODEL_PROVIDER_ENCRYPTION_KEY

# 3. 启动开发服务器
npm run dev
```

启动后访问 `http://localhost:5173`。开发服务器以 `host: true` 启动，同一局域网设备可通过本机 IP 访问。

登录后，在「设置 → 模型偏好」中添加供应商。选用预设可自动填入 API 基础地址和协议，输入自己的 API Key 后点击「获取模型列表」；如果接口没有提供列表，可以手动添加模型 ID。保存供应商后，在「默认模型」中选择一个支持工具调用的模型，再进入作图工作区。

个人供应商须使用标准端口（443）的公网 HTTPS 域名。填写 API 基础地址及供应商所需的路径，例如 `https://api.openai.com/v1`。访问本机、内网地址或需要 3xx 重定向的接口会被 SSRF 防护拦截。原有环境变量里的平台密钥默认禁用；需要游客 AI 试用时，可配置专用试用密钥并设置 `LLM_ENABLE_PLATFORM_MODELS=true`。

### 1.3 常用命令与测试矩阵

| 命令 | 作用 |
| :--- | :--- |
| `npm run dev` | 启动开发服务器（端口 5173，内嵌同源 API/LLM 代理中间件） |
| `npm run build` | 类型检查（`tsc --noEmit`）+ 生产构建到 `dist/` |
| `npm run preview` | 本地预览生产构建产物 |
| `npm test` | 运行画板快照、策略校验、概率同步、请求中止、云端恢复与代理单测 |
| `npm run test:browser` | 运行 Playwright 多视口（窄屏 + 桌面）浏览器 UI 回归测试 |
| `npm run test:integration` | 启动隔离 PocketBase + 内存 SMTP 的端到端集成测试 |
| `npm run test:math` | 可选：运行 6 模式 23 道真机数学验收（支持 `LIVE_GEOGEBRA=1` / `LIVE_LLM=1`） |
| `node --test tests/math-eval.test.mjs tests/math-metrics.test.mjs` | 离线检查判分、题集指纹、请求用量和配对统计 |
| `npm run eval:math` | 在真实 GeoGebra 回放 100 道参考解，需 Chromium 和网络，不用模型 |
| `npm run eval:math -- --live --pilot` | 使用本地默认模型，在 3 道旧题上校准两组评测，会消耗 API 额度 |
| `npm run eval:math -- --live` | [百题配对实测](tests/eval/benchmark.md)，200 次独立作答，每次可能发起多个付费请求 |

GitHub Actions（`.github/workflows/ci.yml`）自动运行不依赖模型密钥的 `npm test`、`npm run build`、`npm run test:browser` 与 `npm run test:integration`。

### 1.4 开发环境代理说明

Vite 开发服务器在同源的 `/api/providers` 下提供个人供应商配置、模型发现和流式作图。设置时浏览器把 API Key 提交给应用服务器，服务器以 `AES-256-GCM`（绑定用户与接口上下文 AAD）加密后保存到 PocketBase。作图时浏览器发送会话内容、登录令牌（`X-PB-Token`）及所选供应商和模型 ID，服务端核对账号后连接上游。已启用的平台试用模型走 `/llm/chat/completions`。

### 1.5 PocketBase 本地联调

账号、云端会话、用量和加密的个人供应商配置保存在 PocketBase `0.40.4`。数据目录在仓库外，邮件设置由超级用户预先配置，迁移不会创建超级用户，也不会改写邮件设置。

启动时需显式指定仓库里的迁移与钩子目录：

```bash
pocketbase.exe serve --dir <用户的数据目录> --migrationsDir <仓库>/pb_migrations --hooksDir <仓库>/pb_hooks
```

Windows 本机示例：

```bash
D:\pocketbase\pocketbase.exe serve --http=127.0.0.1:8090 --dir D:\pocketbase\pb_data --migrationsDir D:\Grade3Proj\AIGeoGebra\pb_migrations --hooksDir D:\Grade3Proj\AIGeoGebra\pb_hooks
```

开发时 `PB_URL` 为 `http://127.0.0.1:8090`。使用以下命令生成 64 位十六进制密钥填入 `MODEL_PROVIDER_ENCRYPTION_KEY` 并妥善备份（重新生成会导致已保存的个人 Key 无法解密）：

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

登录会话在浏览器空闲 30 分钟或登录满 8 小时后到期；升级后按上述参数重启 PocketBase 会自动应用 `1792400005_user_token_duration.js`，使服务端新签发的用户令牌同样遵守 8 小时上限。

---

## 2. 生产部署（腾讯 EdgeOne）

项目支持 EdgeOne Pages 部署（也可通过 Nginx + Node 24 反代部署至独立 Linux 服务器）。EdgeOne 场景下，个人供应商接口由 `cloud-functions/` 下的 Node.js 云函数处理，平台试用与配置接口走 `functions/` Edge Functions。

### 2.1 构建

```bash
npm run build
```

产物输出到 `dist/`。构建脚本会先执行 `tsc --noEmit` 做类型检查，再执行 `vite build`。

### 2.2 部署步骤

1. 将项目推送到 Git 仓库，并在 EdgeOne Pages 控制台导入该项目（或使用 EdgeOne CLI 部署）；
2. 构建命令填写 `npm run build`，输出目录填写 `dist`；
3. 应用 PocketBase 迁移，在平台环境变量中配置可由云函数访问的 HTTPS `PB_URL`、PocketBase 超级用户凭据和 `MODEL_PROVIDER_ENCRYPTION_KEY`，并在可连通供应商 API 的区域启用 Node.js 云函数；
4. 部署完成后访问站点域名。

### 2.3 平台环境变量

| 变量 | 说明 |
| :--- | :--- |
| `MODEL_PROVIDER_ENCRYPTION_KEY` | 个人 API Key 的加密密钥，64 个十六进制字符 |
| `LLM_ENABLE_PLATFORM_MODELS` | 可选，设为 `true` 启用平台试用模型 |
| `LLM_BASE_URL` | 平台试用的 OpenAI 兼容接口地址 |
| `LLM_API_KEY` | 模型供应商密钥 |
| `LLM_MODEL` | 默认模型名称 |

配置完成后重新部署。`/api/status` 仅报告平台试用模型的启用状态。

### 2.4 Edge Functions 说明

- `functions/api/config.js`：`GET /api/config` 返回 `{ pbUrl }`；
- `functions/api/status.js`：`GET /api/status` 返回 `{ configured, model }`；
- `functions/api/models.js` / `test.js` / `gateway.js`：平台试用模型清单、测速与网关展示端点；
- `functions/llm/[[path]].js`：将启用的平台试用请求转发到上游模型服务，注入 `Authorization`，透传 SSE 流并设置 `cache-control: no-store` 与 `x-accel-buffering: no`。

---

## 3. 环境变量

完整环境变量参考根目录 `.env.example`：

| 变量 | 必填 | 说明 | 示例 |
| :--- | :--- | :--- | :--- |
| `MODEL_PROVIDER_ENCRYPTION_KEY` | 个人供应商需要 | 32 字节随机十六进制字符串，保持稳定并备份 | |
| `LLM_ENABLE_PLATFORM_MODELS` | 否 | 设为 `true` 后才启用平台试用配置 | `false` |
| `LLM_BASE_URL` | 平台试用需要 | OpenAI 兼容接口地址（含路径） | `https://api.deepseek.com/v1` |
| `LLM_API_KEY` | 平台试用需要 | 模型供应商 API Key | `sk-...` |
| `LLM_MODEL` | 平台试用需要（未配 `LLM_MODELS` 时） | 默认模型名称 | `deepseek-chat` / `deepseek-flash` |
| `LLM_MODELS` | 否 | 模型列表 JSON（含 `id`/`label`/`baseUrl`/`apiKey`/`gateway`） | `[{"id":"deepseek-chat","label":"DeepSeek",...}]` |
| `PB_URL` | 登录与用量需要 | PocketBase 访问地址，本机开发用 `http://127.0.0.1:8090` | `http://127.0.0.1:8090` |
| `PB_SUPERUSER_EMAIL` | 个人供应商和用量需要 | `_superusers` 超级用户邮箱，仅存于 `.env` 或平台密钥 | |
| `PB_SUPERUSER_PASSWORD` | 个人供应商和用量需要 | 超级用户密码，切勿提交到仓库 | |
| `AI_GATEWAY_API_KEY` | 否 | 供 `LLM_MODELS` 中 `gateway: true` 项使用的密钥 | `sk-...` |
| `AI_GATEWAY_BASE_URL` | 否（预留） | EdgeOne AI Gateway 地址 | `https://ai-gateway.edgeone.link/v1` |
| `AI_GATEWAY_MODEL` | 否 | 网关模型 ID | `@makers/deepseek-v4-flash` |
| `MAKERS_MODELS_KEY` | 否 | 网关独立密钥（仅服务端使用） | `sk-...` |

> `.env` 与 `.env.*`（除 `.env.example`）均已加入 `.gitignore`，切勿将真实密钥提交至仓库。

---

## 4. 目录结构与核心模块设计

### 4.1 目录结构

```text
AIGeoGebra/
├── index.html                      # SPA 入口 HTML
├── package.json                    # 依赖与构建/测试脚本
├── tsconfig.json                   # TypeScript 严格模式配置
├── vite.config.ts                  # Vite 配置与本地同源 API 代理中间件
├── playwright.config.js            # Playwright E2E 测试配置
├── .env.example                    # 环境变量样例
├── public/design/                  # 本地字体、轨道 Logo（orbit.svg）与图标资源
├── src/
│   ├── index.tsx                   # 路由表、鉴权守卫与草稿晋升复用逻辑
│   ├── App.tsx                     # 主工作区：分栏拖拽、会话状态机、流式提交与云端同步
│   ├── board.ts                    # GeoGebra 加载、XML 快照、7 类监听、实测值与样式控制
│   ├── chat.ts                     # AI SDK v6 多步工具调用、DSML 清洗与自愈循环
│   ├── assistant-text.ts           # 流式/历史伪工具协议标记剥离器
│   ├── prompt.ts                   # 6 模式系统提示词、实测值防心算与大画板摘要
│   ├── policy.ts                   # 模式级命令白名单与前置静态语法校验
│   ├── probability.ts              # 无 eval 算术解析与概率计算器 XML 同步
│   ├── modes.ts                    # 6 种计算模式元数据与示例定义
│   ├── CommandLog.tsx              # 按轮次折叠的命令记录与画板对象悬停高亮
│   ├── AccountBar.tsx              # 可折叠侧栏、移动端抽屉、顶栏与双主题切换
│   ├── SessionSidebar.tsx          # 侧栏历史会话列表与快捷新建
│   ├── ModelPicker.tsx             # 支持搜索与分组的模型选择器
│   ├── MenuButton.tsx              # 通用下拉菜单组件
│   ├── confirmation.tsx            # 统一 <dialog> 二次确认框
│   ├── pb.ts / api.ts / session.ts # PocketBase 会话超时、云端串行队列与本机待同步副本
│   ├── providers.ts / markdown.ts  # 个人供应商客户端与 Markdown + KaTeX + DOMPurify 渲染
│   ├── styles.css / workspace.css  # 全局设计 Token 与工作区样式
│   └── pages/                      # 首页、工作台、登录/注册/找回、法律协议、设置子页
├── server/                         # Node 服务端个人供应商加解密与 SSRF 防护
├── functions/                      # EdgeOne Edge Functions 路由与共享代理逻辑
├── cloud-functions/                # EdgeOne Node.js Cloud Functions 入口
├── pb_migrations/                  # PocketBase 数据库迁移脚本
├── pb_hooks/                       # PocketBase 邮箱验证码与用量统计 JSVM 钩子
└── tests/                          # 单元测试、Playwright UI 回归、PB 集成测试与数学验收
```

### 4.2 核心模块说明

- **`board.ts`（GeoGebra 封装）**：动态注入 `deployggb.js`（锁定 `5.4.931.2/web3d/`），CAS 模式轮询 `evalCommandCAS('1+1') === '2'` 确认就绪；封装 `getXML()`/`setXML()` 快照恢复与 7 类画布事件监听；`executeCommands()` 单次最多执行 24 条命令、遇首错即停并标记后续为 `skipped`，通过 `listObjects()` 同时回传定义与真实 `value`，并通过 `drawingControl()` 桥接 `SetLineStyle` / `SetColor` / `SetLineThickness` / `SetCaption` / `ShowLabel` / `StartAnimation` 等教学样式指令；开发态暴露 `window.__aiggb` 便于调试。
- **`chat.ts`（多步 Tool-Calling 闭环）**：基于 Vercel AI SDK v6 `streamText`，采用 `toolChoice: 'auto'`（允许条件矛盾或缺失时先用中文反问澄清）、`stopWhen: stepCountIs(6)` 与单轮最多 5 次工具调用熔断；自动剥离流中意外出现的 `<｜DSML｜` / `<tool_call>` 标记并在不重跑已成功命令的前提下做最多 2 次纠偏重试；对 DeepSeek 推理系列自动注入 `thinking: { type: 'disabled' }`。
- **`prompt.ts` & `policy.ts`**：分模式构造提示词并注入最多 80 个对象的近期优先上下文，强制要求直接引用画板实测 `value` 严禁心算；`policy.ts` 对 3D 白名单、科学计算词法与角度单位、概率 31 个分布命令做前置中文诊断。
- **`probability.ts`**：通过无 `eval` 递归下降解析器读取分布参数与区间，读写 `<probabilityCalculator>` XML 节点实现 Classic 透视 `B` 的分布菜单、参数、区间阴影与曲线联动。
- **`session.ts` & `pb.ts`**：游客数据存于 `localStorage`（`aiggb.*`），登录账号支持本机待同步副本与云端串行队列同步；前端 `SessionAuthStore` 与服务端 8 小时不可刷新令牌协同实现「30 分钟空闲 / 8 小时绝对过期」会话保护。

---

## 5. HTTP 接口说明

### 5.1 平台配置与试用模型代理

- `GET /api/config`：返回 `{ pbUrl }`。
- `GET /api/status`：返回平台试用模型启用状态 `{ configured, model }`。
- `GET /api/models`：返回已启用的平台试用模型列表 `[{ id, label, gateway }]`。
- `POST /api/models/test`：服务端向指定平台模型发最小探测请求，返回连通性与延迟。
- `GET /api/gateway`：返回网关模型展示信息（不含密钥）。
- `POST /llm/chat/completions`：启用平台试用时开放的 OpenAI 兼容 SSE 代理；携带 `X-PB-Token` 且流正常结束后，从尾部 `usage` 块记录真实 Token 用量到 PocketBase `usage_events`。

### 5.2 个人供应商与 PocketBase 钩子

- `GET / POST /api/providers`、`PUT / DELETE /api/providers/:id`：管理当前登录账号的个人供应商（密钥仅在服务端 `AES-256-GCM` 加密保存，不回传明文）。
- `POST /api/providers/discover` & `POST /api/providers/:id/test`：上游模型列表自动发现与连通测速。
- `POST /api/providers/:id/chat/completions` & `/api/providers/:id/messages`：个人供应商 OpenAI 兼容 / Anthropic SSE 流式代理，强制公网 HTTPS IPv4 SSRF 校验并记录真实用量。
- PocketBase JSVM 钩子：`POST /api/auth/request-code`、`register`、`reset-password`、`change-email`（4 位验证码，60s 冷却，10 分钟有效，5 次防爆破）与 `GET /api/usage/summary`。

---

## 6. 常见问题（FAQ）

- **Q1：页面显示“模型未配置”怎么办？**
  登录后前往「模型偏好」添加个人供应商并选择默认模型；若提示供应商服务未配置，请检查 `PB_URL`、`PB_SUPERUSER_*` 及 `MODEL_PROVIDER_ENCRYPTION_KEY`。
- **Q2：画板一直显示“正在加载画板…”，最后提示超时？**
  入口脚本 `https://www.geogebra.org/apps/deployggb.js` 下载超时为 30 秒。首次载入共享运行时最多等待 90 秒，复用运行时后，3D 和 CAS 初始化最多等待 60 秒，其他模式为 30 秒。请确认网络可正常访问 `geogebra.org`。
- **Q3：为什么有些命令失败了？自动修复会重复画成功的部分吗？**
  常见失败原因包括中文命令名、括号不匹配、模式策略限制或引用未创建对象。系统遇到首条失败即停，重试时仅提交修正后的失败命令与 `skipped` 命令，不会重复已成功构造。
- **Q4：为什么使用 DeepSeek 推理模型时关闭了思考模式？**
  `deepseek-flash` / `deepseek-reasoner` / `deepseek-v*` 开启思考模式时易与结构化工具调用冲突，项目在 `chat.ts` 中自动注入 `thinking: { type: 'disabled' }`。
- **Q5：会话保存在哪里？如何彻底清除？**
  游客模式保存于浏览器 `localStorage`（`aiggb.*`），登录后新会话写入 PocketBase（不会自动上传游客旧会话）；退出仅清理登录态，设置中的「清空本机缓存」仅清理本地 `aiggb.*` 键，不影响云端数据。
- **Q6：概率模式为什么内嵌 Classic 计算器？**
  GeoGebra 概率计算器面板由 Classic 透视 `B` 提供，项目通过同步画板 XML 驱动分布菜单、区间阴影与曲线刷新。
- **Q7：浏览器网络请求里为什么看不到 API Key？**
  前端仅请求同源 `/api/providers/*` 或 `/llm/*`，密钥由服务端代理解密或从环境变量注入，绝不下发至浏览器。

---

## 7. 安全提示

- `.env` 与 `.env.local` 已加入 `.gitignore`，切勿将真实密钥提交至仓库；生产密钥请配置于部署平台或服务器受保护环境变量中。
- `.edgeone/` 等本地部署产物可能内联运行时环境变量，已列入 `.gitignore`，离线分发目录时请先清理或脱敏。
- 模型输出均经 `DOMPurify` 消毒后再渲染，但在公网开放使用时仍建议配置接口速率限制与必要的内容安全策略。

---

<p align="right"><a href="#dev-top">返回顶部</a> &middot; <a href="README.md">返回简体中文 README</a> &middot; <a href="README.en.md">Back to English README</a></p>
