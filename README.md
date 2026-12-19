<a id="readme-top"></a>

<div align="center">

[![CI][ci-shield]][ci-url]
[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<br />

<a href="https://github.com/Scudlen7/AIGeoGebra">
  <img src="public/design/mark.svg" alt="AI GeoGebra Logo" width="88" height="88">
</a>

<h1 align="center">AI GeoGebra</h1>

<p align="center">
  <strong>自然语言驱动的交互式数学工坊</strong>
  <br />
  用一句中文或一张题图，在真实 GeoGebra 画板上完成作图、函数探究、概率分析与符号计算。
  <br />
  <br />
  <strong>简体中文</strong> &middot; <a href="README.en.md">English</a>
  <br />
  <br />
  <a href="https://47.123.3.22/"><strong>🌐 在线体验 »</strong></a>
  &middot;
  <a href="DEVELOPMENT.md"><strong>📘 开发与部署文档</strong></a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">🐛 反馈问题</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">💡 提出建议</a>
</p>

<br />

[![SolidJS][SolidJS-badge]][SolidJS-url]
[![TypeScript][TypeScript-badge]][TypeScript-url]
[![Vite][Vite-badge]][Vite-url]
[![GeoGebra][GeoGebra-badge]][GeoGebra-url]
[![Vercel AI SDK][AISDK-badge]][AISDK-url]
[![KaTeX][KaTeX-badge]][KaTeX-url]
[![PocketBase][PocketBase-badge]][PocketBase-url]

</div>

---

<!-- TABLE OF CONTENTS -->
<details open>
<summary><strong>📑 目录（点击展开 / 收起）</strong></summary>

- [✨ 为什么选择 AI GeoGebra](#-为什么选择-ai-geogebra)
- [🧭 六大数学计算模式](#-六大数学计算模式)
- [🧠 工作原理与时序架构](#-工作原理与时序架构)
- [🚀 核心功能全景](#-核心功能全景)
- [🎨 界面与体验设计](#-界面与体验设计)
- [⚡ 快速开始](#-快速开始)
- [⌨️ 快捷键与提示词速查](#️-快捷键与提示词速查)
- [🧪 质量保障与测试矩阵](#-质量保障与测试矩阵)
- [🗺️ 演进路线图](#️-演进路线图)
- [❓ 常见问题（FAQ）](#-常见问题faq)
- [🤝 参与贡献](#-参与贡献)
- [📄 开源协议与致谢](#-开源协议与致谢)

</details>

---

## ✨ 为什么选择 AI GeoGebra

> [!NOTE]
> **AI GeoGebra** 将「自然语言理解」与「真实数学引擎」无缝融合：左侧与数学助手对话，右侧内嵌完整的官方 [GeoGebra](https://www.geogebra.org/) 计算器引擎，所画即所得、所算可验证。

```diff
- 传统 GeoGebra：需要记忆大量英文命令与参数顺序，教学演示准备成本高
- 通用 AI 聊天机器人：只能用文字描述图形，无法真正绘制、拖拽或回传精确测量值
+ AI GeoGebra：自然语言 / 多图 / PDF 识题 → 有序命令实时作图 → 报错自愈 → 实测值防心算
+ 课堂与自研友好：支持双主题与黑板反色护眼、投屏大字号、多格式导出、二维码只读分享
```

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🧭 六大数学计算模式

每个模式拥有独立的会话记录、专属命令白名单与前置静态语法诊断：

| 模式 | 内嵌官方引擎 | 核心能力 | 推荐示例 |
| :--- | :---: | :--- | :--- |
| **平面几何** | `Geometry` | 点、线、圆、多边形、切线、外心/垂心构造与坐标系显隐 | `画三角形 ABC，A(0,0)、B(4,0)、C(1,3)，并作出 AB 边上的高` |
| **空间几何（3D）** | `3D` | 空间点线面、棱锥、棱柱、球、圆柱、圆锥与二元曲面旋转观察 | `画棱锥 ABCD，底面 A(0,0,0)、B(3,0,0)、C(1,2,0)，顶点 D(1,1,3)` |
| **概率分布** | `Classic (B)` | 正态、t、卡方、F、二项、泊松等 15 类分布的区间概率与分位数联动 | `标准正态分布，求小于 1.96 的概率` |
| **科学计算** | `Scientific` | 初等函数、根式、对数、阶乘、科学计数法，支持角度制 / 弧度制切换 | `计算 30 度的正弦，再加上 log(100)` |
| **函数绘图** | `Graphing` | 二维函数、方程、不等式、动态参数滑块与曲线交点实时标注 | `用滑块 a 探索 y=a(x-1)² 的开口` |
| **符号计算（CAS）** | `CAS` | 方程精确求解、因式分解、化简、符号求导、定积分与极限计算 | `求 x²-5x+6=0 的精确解` |

> [!TIP]
> 在首页、帮助页（`/help`）或快捷键命令面板（<kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd>）中，均支持**一键带入任意示例题**直接打开对应画板。

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🧠 工作原理与时序架构

### 整体数据流

```mermaid
flowchart LR
  A["中文描述 / 题图 / PDF"] --> B["AI 助手 (AI SDK v6 Tool Calling)"]
  B -->|"提交有序 GeoGebra 命令"| C["前置策略与语法诊断"]
  C -->|"实时执行"| D["真实 GeoGebra 画板"]
  D -->|"回传对象、实测 value 与报错"| B
  D -->|"手动拖拽/描点监听"| E["云端 / 本机 XML 快照持久化"]
  B -->|"严格依据实测值"| F["中文步骤说明 + KaTeX 公式"]
```

### 多步工具调用与自动纠错时序

```mermaid
sequenceDiagram
  autonumber
  actor U as 用户 / 教师
  participant W as AI GeoGebra 工作区
  participant L as 服务端安全代理 / LLM
  participant G as GeoGebra 引擎

  U->>W: 输入题目或上传多图 / PDF
  W->>L: 发送上下文 + 近期画板对象（最多 80 个）
  L-->>W: 返回 applyCommands 工具调用（有序英文命令）
  W->>G: 前置校验后按序执行（单批最多 24 条）
  alt 某条命令失败或返回未定义（?）
    G-->>W: 遇首错即停，标记后续 skipped 并生成中文诊断
    W->>L: 回传失败原因与已成功对象
    L-->>W: 仅修正失败与未执行命令（不重复成功步骤）
    W->>G: 执行修正命令直至成功
  end
  G-->>W: 回传真实计算值（坐标 / 长度 / 角度 / 符号解）
  L-->>W: 结合实测值流式输出中文解答与 KaTeX
  W-->>U: 高亮展示图形、步骤记录与实时云端同步状态
```

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🚀 核心功能全景

| 能力领域 | 功能特性 | 状态 |
| :--- | :--- | :---: |
| **AI 作图闭环** | 多步 Tool Calling、遇错即停、仅重试失败/未执行命令、自动剥离 DSML 伪工具标记 | ✅ |
| **防心算校验** | 坐标、距离、角度、面积与符号解直接引用画板实测 `value`，显著减少幻觉 | ✅ |
| **深度思考可视化** | 可切换「深度思考」开关，流式展示思考过程、执行步数与耗时（自动折叠收起） | ✅ |
| **多模态附件栏** | 支持拖拽/粘贴/上传最多 6 个附件（PNG/JPEG/WebP、PDF 文本与扫描页转图、TXT/MD/CSV/JSON/TEX）与大图预览轮播 | ✅ |
| **快捷命令面板** | 全局 <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> 搜索操作、新建模式会话、直达云端历史、一键导出与切主题 | ✅ |
| **多格式导出与分享** | 支持导出 `PNG`、`SVG`、可打印排版讲义（`PDF`）、完整 `JSON` 会话及带二维码的公开只读分享链接 | ✅ |
| **智能会话管理** | AI 自动生成标题、就地重命名、收藏置顶、题型筛选、列表 / 零孤儿 Bento 缩略图墙视图、5 秒可撤销删除 | ✅ |
| **教学样式与演示** | 辅助线虚线/颜色/线宽/动点动画控制、一键居中适配、专注全屏画板与优化版投屏大字号模式 | ✅ |
| **个人模型与安全** | 内置 20+ 国内/海外/高校预设供应商（OpenAI 兼容 & Anthropic），API Key `AES-256-GCM` 加密存储 + SSRF 防护 | ✅ |
| **双态存储与会话保护** | `/try` 游客本地即开即用；登录账号云端串行队列同步 + 30 分钟空闲 / 8 小时绝对过期令牌策略 | ✅ |

> [!IMPORTANT]
> **隐私与安全**：浏览器端绝不会接触任何模型 API Key。个人供应商 Key 在服务端使用 `AES-256-GCM`（绑定用户与接口上下文 AAD）加密存储，仅允许标准 HTTPS 公网域名并拦截内网/重定向请求；所有模型输出均经 `DOMPurify` 消毒后渲染。

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🎨 界面与体验设计

本次全端升级采用 **精密光学数学工坊（Precision Optical Atelier）** 设计语言，兼顾瑞士国际主义网格秩序与克制的光学毛玻璃纵深：

- **双主题光学色板**
  - **浅色制图宣纸**：`#f4f7f9` 细微坐标网格底 + 纯白画纸卡片 + 松青强调色 `#0b6e75` + 铜金置顶高亮 `#b96e0e`；
  - **深色观测站黑板**：`#091119` 低眩光深岩板 + 光学青玉 `#4dd8c8`，并新增 **夜间柔和画布** 与 **黑板反色护眼** 双重选项。
- **首页多标签交互实验室**：无需加载外部引擎，即可直接拖拽体验「直径所对圆周角（泰勒斯定理）」、「二次函数与直线交点（判别式 Δ）」与「标准正态分布区间阴影」实时联动。
- **全端统一图标与浏览器表面打磨**：全部操作图标采用统一 Phosphor 风格 SVG 矢量图标（零杂乱 Emoji/Unicode 字符），定制细圆角滚动条、选中高亮与等宽数字排版（`tabular-nums`）。
- **无障碍与多端响应式**：全站针对 `1440px`、`1024px`、`768px`、`390px`、`320px` 深度适配，完整支持键盘导航、焦点管理、`prefers-reduced-motion` 与高对比度降级。

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## ⚡ 快速开始

> [!WARNING]
> **环境要求**：`Node.js ≥ 20.19`（建议 LTS）、`PocketBase 0.40.4`（用于账号、云端会话、用量与个人供应商），以及可访问 `https://www.geogebra.org/` 的网络环境。

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/Scudlen7/AIGeoGebra.git
cd AIGeoGebra
npm install

# 2. 复制环境变量模板并填写配置（切勿提交 .env）
cp .env.example .env

# 3. 启动本地开发服务器（http://localhost:5173）
npm run dev
```

登录后前往 **「账户设置 → 模型偏好 → 高级设置：自定义模型供应商」** 添加个人 API Key 并设为默认模型即可开始作图。

> 完整的 PocketBase 本地联调、环境变量表、EdgeOne Pages 生产部署、目录结构与 HTTP 接口说明请查阅：**[📘 开发与部署文档（DEVELOPMENT.md）](DEVELOPMENT.md)**

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## ⌨️ 快捷键与提示词速查

| 快捷键 | 作用域 | 功能 |
| :--- | :---: | :--- |
| <kbd>Enter</kbd> | 输入框 | 发送当前问题 |
| <kbd>Shift</kbd> + <kbd>Enter</kbd> | 输入框 | 换行输入 |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> | 工作区 | 全局快捷发送 |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> | 全站 | 打开快捷命令面板（搜会话 / 切模式 / 导出 / 切主题） |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>B</kbd> | 桌面侧栏 | 折叠或展开左侧导航栏 |
| <kbd>Esc</kbd> | 全站 | 停止生成、关闭弹窗或退出专注画板 |

<details>
<summary><strong>📝 点击展开：六大模式精选提示词模板</strong></summary>

- **平面几何**
  - `已知三角形 ABC，A(0,0)、B(5,0)、C(1,4)，求外接圆、外心及半径。`
  - `画以 O(0,0) 为圆心、半径为 2 的圆，在圆外取点 P(5,1)，过 P 作圆的两条切线并标出切点。`
  - `作边长为 4 的正三角形 ABC，作出三条中线并标出重心 G，测量 AG 的长度。`
- **空间几何（3D）**
  - `画棱锥 ABCD，底面 A(0,0,0)、B(3,0,0)、C(1,2,0)，顶点 D(1,1,3)，并标出棱长。`
  - `画平面 ABC（A(0,0,0)、B(3,0,0)、C(0,3,1)）和直线 PQ（P(0,0,3)、Q(3,3,0)），标出交点。`
  - `画出二元曲面 f(x, y) = x^2 + y^2 并解释它的开口方向与对称性。`
- **函数绘图**
  - `画出 y=x² 与 y=2x+3，求交点并解释解法。`
  - `创建滑块 a、b，画出二次函数 f(x) = a(x-b)² 并说明参数变化规律。`
- **概率分布**
  - `标准正态分布 Z ~ N(0,1)，求 P(-1.96 ≤ Z ≤ 1.96) 并解释意义。`
  - `二项分布 B(10, 0.5)，求恰好成功 6 次以及至少成功 7 次的概率。`
- **科学计算**
  - `计算 sin(30°) + cos(60°) + log(100) 的值，写出巧算步骤。`
  - `计算 (2.5 × 10^3) × (3.2 × 10^-1) 的结果。`
- **符号计算（CAS）**
  - `精确求解 x² - 5x + 6 = 0，并给出对应的因式分解过程。`
  - `对 f(x) = x³ + 2x 求导，并计算定积分 ∫₀¹ 2x dx。`

</details>

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🧪 质量保障与测试矩阵

| 命令 | 说明 | 覆盖范围 |
| :--- | :--- | ---: |
| `npm run build` | `tsc --noEmit` 严格类型检查 + Vite 生产打包 | 全量源码 |
| `npm test` | `node:test` 单元测试（状态机、画板快照、概率解析、代理、附件） | 101+ 用例 |
| `npm run test:browser` | Playwright 多视口（320px ~ 1440px）端到端 UI 与无障碍回归 | 3 个测试集 |
| `npm run test:integration` | 启动隔离 PocketBase + 内存 SMTP 实测认证、分享与用量闭环 | 端到端集成 |
| `npm run test:math` | 可选：6 模式 23 道真机数学验收（支持 `LIVE_GEOGEBRA=1` / `LIVE_LLM=1`） | 数学正确性 |

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🗺️ 演进路线图

- [x] 六大数学计算模式（平面几何 / 3D / 概率 / 科学计算 / 函数绘图 / CAS）全量接入
- [x] 多步 Tool Calling 自愈、画板实测值回传与教学样式/动点控制
- [x] 多图 / PDF / 文本附件栏、大图预览轮播与深度思考可视化
- [x] 全端精密光学设计系统升级（双主题 + 黑板反色 + 统一 SVG 图标体系）
- [x] 首页多标签交互数学实验室、工作台零孤儿 Bento 缩略图墙与交互式帮助页
- [x] 全局 `Ctrl/⌘ + K` 命令面板、回答与代码块一键复制、就地重命名
- [x] 多格式导出（PNG / SVG / PDF / JSON）与二维码公开只读分享链接
- [ ] 作图步骤时间轴回放播放器（逐步演示每条构造动画）
- [ ] GeoGebra 静态核心资源可选本地镜像 / 离线缓存支持
- [ ] 课堂合集与题目模板库云端分享广场

更多讨论与计划请前往 [GitHub Issues](https://github.com/Scudlen7/AIGeoGebra/issues)。

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## ❓ 常见问题（FAQ）

<details>
<summary><strong>Q1：页面显示“模型未配置”怎么办？</strong></summary>

登录后前往「账户设置 → 模型偏好」，展开「高级设置：自定义模型供应商」添加你自己的 OpenAI 兼容或 Anthropic 接口并设为默认模型即可。
</details>

<details>
<summary><strong>Q2：深色模式下画板太亮怎么办？</strong></summary>

在工作区右侧画板右上角的「更多选项（⋮）」中，可开启 **夜间柔和画布** 或 **黑板反色护眼**，瞬间将白底画布切换为护眼暗色黑板风格。
</details>

<details>
<summary><strong>Q3：画板加载超时或失败怎么恢复？</strong></summary>

GeoGebra 脚本动态加载自 `geogebra.org`。若网络波动导致失败，点击画板中央的「重新加载」即可重试，当前对话与草稿不会丢失。
</details>

<details>
<summary><strong>Q4：命令失败后自动修复会不会重复画已经成功的对象？</strong></summary>

不会。系统遇首错即停，并仅把修正后的失败命令和 `skipped` 命令发回画板，不会重复创建已经成功的对象。
</details>

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 🤝 参与贡献

欢迎通过 Issue 反馈问题、提出建议，或发起 Pull Request 共建：

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feat/your-feature`
3. 参照 [DEVELOPMENT.md](DEVELOPMENT.md) 启动本地环境并跑通 `npm test && npm run build && npm run test:browser`
4. 提交变更：`git commit -m 'feat: describe your change'`
5. 推送分支并发起 Pull Request

### 贡献者

<a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
</a>

<p align="right">(<a href="#readme-top">⬆️ 返回顶部</a>)</p>

---

## 📄 开源协议与致谢

本项目基于 **MIT License** 开源，详见 [LICENSE](LICENSE)。

特别鸣谢以下开源项目与设计灵感：

- [GeoGebra](https://www.geogebra.org/) — 强大的动态数学与符号计算引擎
- [SolidJS](https://www.solidjs.com/) & [Vite](https://vite.dev/) — 轻量极速的响应式前端架构
- [Vercel AI SDK](https://sdk.vercel.ai/) — 统一的多步 Tool Calling 流式框架
- [PocketBase](https://pocketbase.io/) — 简洁可靠的认证与实时后端
- [KaTeX](https://katex.org/) — 高性能数学公式排版
- [Phosphor Icons](https://phosphoricons.com/) — 统一精致的矢量图标语言
- [NameThatUI](https://namethatui.com/) — 交互组件与无障碍语义参考
- [guodongxiaren/README](https://github.com/guodongxiaren/README) & [Best-README-Template](https://github.com/othneildrew/Best-README-Template) — GitHub Flavored Markdown 排版参考

<p align="center">
  <sub>Made with ❤️ for Mathematics Education & Exploration · <a href="https://github.com/Scudlen7/AIGeoGebra">Scudlen7/AIGeoGebra</a></sub>
</p>

<!-- MARKDOWN LINKS & IMAGES -->
[ci-shield]: https://img.shields.io/github/actions/workflow/status/Scudlen7/AIGeoGebra/ci.yml?branch=main&style=for-the-badge&label=CI
[ci-url]: https://github.com/Scudlen7/AIGeoGebra/actions/workflows/ci.yml
[contributors-shield]: https://img.shields.io/github/contributors/Scudlen7/AIGeoGebra.svg?style=for-the-badge
[contributors-url]: https://github.com/Scudlen7/AIGeoGebra/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/Scudlen7/AIGeoGebra.svg?style=for-the-badge
[forks-url]: https://github.com/Scudlen7/AIGeoGebra/network/members
[stars-shield]: https://img.shields.io/github/stars/Scudlen7/AIGeoGebra.svg?style=for-the-badge
[stars-url]: https://github.com/Scudlen7/AIGeoGebra/stargazers
[issues-shield]: https://img.shields.io/github/issues/Scudlen7/AIGeoGebra.svg?style=for-the-badge
[issues-url]: https://github.com/Scudlen7/AIGeoGebra/issues
[license-shield]: https://img.shields.io/github/license/Scudlen7/AIGeoGebra.svg?style=for-the-badge
[license-url]: https://github.com/Scudlen7/AIGeoGebra/blob/main/LICENSE

[SolidJS-badge]: https://img.shields.io/badge/SolidJS-2C4F7C?style=for-the-badge&logo=solid&logoColor=white
[SolidJS-url]: https://www.solidjs.com/
[TypeScript-badge]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Vite-badge]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[Vite-url]: https://vite.dev/
[GeoGebra-badge]: https://img.shields.io/badge/GeoGebra-6666CC?style=for-the-badge&logo=geogebra&logoColor=white
[GeoGebra-url]: https://www.geogebra.org/
[AISDK-badge]: https://img.shields.io/badge/Vercel_AI_SDK-000000?style=for-the-badge&logo=vercel&logoColor=white
[AISDK-url]: https://sdk.vercel.ai/
[KaTeX-badge]: https://img.shields.io/badge/KaTeX-016A71?style=for-the-badge&logo=latex&logoColor=white
[KaTeX-url]: https://katex.org/
[PocketBase-badge]: https://img.shields.io/badge/PocketBase-B8DBE4?style=for-the-badge&logo=pocketbase&logoColor=1c1b18
[PocketBase-url]: https://pocketbase.io/
