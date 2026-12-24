<a id="readme-top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/hero-light.webp">
  <img alt="AI GeoGebra — 自然语言驱动的交互式数学工坊" src="assets/readme/hero-light.webp" width="100%">
</picture>

<br />

<p>
  <strong>简体中文</strong> &nbsp;·&nbsp; <a href="README.en.md">English</a>
  &nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="https://47.123.3.22/"><strong>🌐 在线体验</strong></a>
  &nbsp;·&nbsp;
  <a href="#-快速开始"><strong>⚡ 快速开始</strong></a>
  &nbsp;·&nbsp;
  <a href="DEVELOPMENT.md"><strong>📘 开发与部署文档</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new"><strong>🐛 反馈问题</strong></a>
</p>

<p>
  <a href="https://github.com/Scudlen7/AIGeoGebra/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Scudlen7/AIGeoGebra/ci.yml?branch=main&style=flat-square&label=CI&labelColor=0f1f2e&color=0b6e75"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-0b6e75?style=flat-square&labelColor=0f1f2e"></a>
  <img alt="SolidJS + TypeScript" src="https://img.shields.io/badge/SolidJS_1.9-TypeScript_5.8-126ca8?style=flat-square&labelColor=0f1f2e">
  <img alt="GeoGebra 5.4" src="https://img.shields.io/badge/GeoGebra-5.4.931.2-3e5ec4?style=flat-square&labelColor=0f1f2e">
  <img alt="Vercel AI SDK v6" src="https://img.shields.io/badge/AI_SDK-v6-1d7660?style=flat-square&labelColor=0f1f2e">
</p>

</div>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-workbench-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-workbench-light.webp">
    <img alt="AI GeoGebra 实时作图工作区：直角三角形外接圆与外心构造及实测值验证" src="assets/readme/showcase-workbench-light.webp" width="100%">
  </picture>
  <br />
  <sub>真实线上截图（<code>47.123.3.22</code>）：一句中文描述直角三角形外接圆，AI 生成有序 GeoGebra 命令并回传实测值（外心 <code>O(2, 1.5)</code>，半径 <code>OB = 2.5</code>，斜边 <code>BC = 5</code>），自动适配浅色「制图宣纸」与深色「观测站」双主题。</sub>
</p>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## 为什么是 AI GeoGebra

> 左侧与数学助手对话，右侧内嵌完整的官方 **[GeoGebra](https://www.geogebra.org/)** 动态数学引擎——**所画即所得，所算可拖拽验证**。

<table width="100%">
  <thead>
    <tr>
      <th width="33%" align="left">传统动态数学软件</th>
      <th width="33%" align="left">通用 AI 对话机器人</th>
      <th width="34%" align="left">✦ AI GeoGebra</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">需要记忆大量英文命令与参数顺序，课堂临时演示与学生探究门槛较高。</td>
      <td valign="top">只能用文字和伪代码描述图形，无法真正绘制、拖拽，坐标与面积容易心算幻觉。</td>
      <td valign="top"><strong>自然语言 / 题图 / PDF</strong> → 有序命令实时作图 → <strong>报错增量自愈</strong> → <strong>实测值回传防心算</strong>，一键导出与二维码分享。</td>
    </tr>
  </tbody>
</table>

<br />

<table>
  <tr>
    <td width="58%" valign="middle">
      <img src="assets/readme/lab-thales-dark.gif" alt="首页交互数学实验室：拖动圆周点 P 实时验证泰勒斯定理" width="100%">
    </td>
    <td width="42%" valign="middle">
      <h3>零等待交互数学实验室</h3>
      <p>无需登录，也无需等待外部引擎加载，首页即内置 <strong>3 个可拖拽实时 SVG 实验</strong>：</p>
      <ul>
        <li><strong>泰勒斯定理</strong>：拖动圆周点 <code>P</code>，实时联动圆心角 <code>θ</code>、圆周角与弦长比</li>
        <li><strong>判别式交点</strong>：调节二次函数开口 <code>a</code> 与直线斜率 <code>k</code>，动态观察 <code>Δ</code> 与实数交点</li>
        <li><strong>正态分布概率</strong>：拖动临界值 <code>z</code>，实时更新阴影面积、左右尾概率与密度值</li>
      </ul>
      <p><a href="https://47.123.3.22/"><strong>立即体验在线实验 →</strong></a></p>
    </td>
  </tr>
</table>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## 六大数学计算模式

每个模式拥有独立的会话记录、专属命令白名单与前置静态语法诊断，可在首页、`/help` 或 <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> 命令面板中一键带入示例题：

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/modes-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/modes-light.svg">
    <img alt="AI GeoGebra 六大数学计算模式：平面几何、空间几何、概率分布、科学计算、函数绘图、符号计算" src="assets/readme/modes-light.svg" width="100%">
  </picture>
</p>

<details>
<summary><strong>📝 展开查看六大模式精选提示词模板</strong></summary>

<br />

| 模式 | 官方引擎 | 推荐提示词 |
| :--- | :---: | :--- |
| **平面几何** | `Geometry` | `已知三角形 ABC，A(0,0)、B(5,0)、C(1,4)，求外接圆、外心及半径。` |
| **空间几何（3D）** | `3D` | `画出二元曲面 f(x, y) = x^2 + y^2 并解释它的开口方向与对称性。` |
| **概率分布** | `Classic (B)` | `标准正态分布 Z ~ N(0,1)，求 P(-1.96 ≤ Z ≤ 1.96) 并解释意义。` |
| **科学计算** | `Scientific` | `计算 sin(30°) + cos(60°) + log(100) 的值，写出巧算步骤。` |
| **函数绘图** | `Graphing` | `画出 y=x² 与 y=2x+3，求交点并解释解法。` |
| **符号计算（CAS）** | `CAS` | `对 f(x) = x³ + 2x 求导，并计算定积分 ∫₀¹ 2x dx。` |

</details>

<br />

## 界面与工作流画廊

### 四大引擎实测画板（真实线上渲染）

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-gallery-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-gallery-light.webp">
    <img alt="真实 GeoGebra 四大引擎运行效果：3D 抛物面、抛物线与直线交点、标准正态分布阴影、CAS 符号求导" src="assets/readme/showcase-gallery-light.webp" width="100%">
  </picture>
</p>

### 响应式多端、效率面板与用量看板

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-landing-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-landing-light.webp">
        <img alt="桌面端与移动端 390px 响应式首页预览" src="assets/readme/showcase-landing-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>桌面 + 移动端全断点适配</strong> · 从 <code>320px</code> 手机到 <code>1440px+</code> 宽屏一致优雅</sub></p>
    </td>
    <td width="50%" valign="top">
      <img alt="全局 Ctrl/Cmd + K 快捷命令面板" src="assets/readme/showcase-palette-dark.webp" width="100%">
      <p align="center"><sub><strong>全局命令面板（<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>）</strong> · 搜索会话、切换模式、导出与切主题</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-dashboard-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-dashboard-light.webp">
        <img alt="AI GeoGebra 工作台：累计请求、云端会话、月度用量与近 7 天统计图表" src="assets/readme/showcase-dashboard-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>我的工作台（Dashboard）</strong> · 汇总 AI 用量、近 7 天请求分布，支持列表 / 缩略图墙视图、题型筛选、置顶收藏与 5 秒撤销删除</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><strong>🎨 展开查看：液态玻璃登录页双主题预览</strong></summary>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-login-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-login-light.webp">
    <img alt="AI GeoGebra 液态玻璃登录页预览" src="assets/readme/showcase-login-light.webp" width="100%">
  </picture>
</p>

</details>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## 工作原理与自愈架构

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/arch-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/arch-light.svg">
    <img alt="AI GeoGebra 系统架构与增量自愈反馈回路" src="assets/readme/arch-light.svg" width="100%">
  </picture>
</p>

<details>
<summary><strong>📐 展开查看 Mermaid 工具调用时序源码</strong></summary>

<br />

```mermaid
sequenceDiagram
  autonumber
  actor U as 用户 / 教师
  participant W as AI GeoGebra 工作区
  participant L as 安全代理 / LLM
  participant G as GeoGebra 引擎

  U->>W: 输入题目或上传多图 / PDF
  W->>L: 发送上下文 + 近期画板对象（最多 80 个）
  L-->>W: 返回 applyCommands 工具调用（有序英文命令）
  W->>G: 前置策略校验后按序执行（单批最多 24 条）
  alt 某条命令失败或返回未定义（?）
    G-->>W: 遇首错即停，标记后续 skipped 并生成中文诊断
    W->>L: 回传失败原因与已成功对象
    L-->>W: 仅修正失败与未执行命令（不重复成功步骤）
    W->>G: 执行修正命令直至成功
  end
  G-->>W: 回传真实测量值（坐标 / 长度 / 角度 / 符号解）
  L-->>W: 结合实测值流式输出中文步骤与 KaTeX
  W-->>U: 高亮展示图形、命令记录与云端 XML 快照同步
```

</details>

<br />

## 核心工程特性

<table width="100%">
  <tr>
    <td width="33%" valign="top">
      <h4>🔁 多步增量自愈</h4>
      <p>基于 Vercel AI SDK v6 多步工具调用（<code>stepCountIs(6)</code>），遇首错即停并仅重试失败与 <code>skipped</code> 队列；自动剥离伪 DSML / <code>tool_call</code> 协议标记。</p>
    </td>
    <td width="33%" valign="top">
      <h4>🎯 实测值防心算</h4>
      <p>坐标、长度、角度、面积与符号解直接读取画板 <code>value</code>，推理默认采用低温度（<code>0.2</code>）与近期优先 80 对象摘要，显著降低数值幻觉。</p>
    </td>
    <td width="34%" valign="top">
      <h4>📎 多模态附件栏</h4>
      <p>支持拖拽、粘贴与上传最多 <strong>6 份</strong>附件（<code>PNG/JPEG/WebP</code>、可提取文本或转图的 <code>PDF</code>、以及 <code>TXT/MD/CSV/JSON/TEX</code>）与大图预览轮播。</p>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h4>🎓 教学演示与导出</h4>
      <p>支持辅助线虚线/配色/线宽/动点动画控制、一键居中适配、专注全屏与黑板反色护眼；导出 <code>PNG</code>、<code>SVG</code>、可打印 <code>PDF</code> 讲义、<code>JSON</code> 与二维码只读分享。</p>
    </td>
    <td width="33%" valign="top">
      <h4>🔐 20+ 供应商与加密</h4>
      <p>内置 <strong>20 个预设</strong>（10 国内官方 + 9 海外/聚合 + ECNU），兼容 OpenAI 与 Anthropic 协议；个人 API Key 服务端 <code>AES-256-GCM</code> 绑定 AAD 加密存储 + 公网 HTTPS SSRF 防护。</p>
    </td>
    <td width="34%" valign="top">
      <h4>💾 双态存储与安全会话</h4>
      <p><code>/try</code> 游客本地即开即用；登录账号云端串行队列同步与 7 类画布事件监听，配合 <strong>30 分钟空闲 / 8 小时绝对过期</strong> 令牌策略与 <code>DOMPurify</code> 消毒。</p>
    </td>
  </tr>
</table>

> [!IMPORTANT]
> **隐私与安全边界**：浏览器端绝不接触任何模型 API Key。个人密钥经服务端校验后仅允许标准端口（443）的公网 HTTPS 域名，并拦截内网地址与 3xx 重定向。

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## 快速开始

> [!NOTE]
> **环境要求**：`Node.js ≥ 20.19`（推荐 LTS）、`PocketBase 0.40.4`（账号、云端会话与个人供应商加密存储），以及可访问 `https://www.geogebra.org/` 的网络环境。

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

登录后前往 **「账户设置 → 模型偏好」** 添加个人 API Key 并设为默认模型即可开始作图。

> 完整的 PocketBase 本地联调、环境变量表、腾讯 EdgeOne Pages 生产部署、目录结构与 HTTP 接口说明请查阅：**[📘 开发与部署文档（DEVELOPMENT.md）](DEVELOPMENT.md)**

<br />

<details>
<summary><strong>⌨️ 展开查看：常用快捷键速查</strong></summary>

<br />

| 快捷键 | 作用域 | 功能 |
| :--- | :---: | :--- |
| <kbd>Enter</kbd> | 输入框 | 发送当前问题 |
| <kbd>Shift</kbd> + <kbd>Enter</kbd> | 输入框 | 在输入框内换行 |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> | 工作区 | 全局快捷发送 |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> | 全站 | 打开快捷命令面板（搜会话 / 切模式 / 导出 / 切主题） |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>B</kbd> | 桌面侧栏 | 折叠或展开左侧导航栏 |
| <kbd>Esc</kbd> | 全站 | 停止生成、关闭弹窗或退出专注画板 |

</details>

<details>
<summary><strong>🧪 展开查看：质量保障与测试矩阵</strong></summary>

<br />

| 命令 | 说明 | 实测覆盖 |
| :--- | :--- | ---: |
| `npm run build` | `tsc --noEmit` 严格类型检查 + Vite 生产构建 | 全量源码 |
| `npm test` | `node:test` 单元测试（状态机、快照、策略、概率、代理、附件） | **101 / 101 通过** |
| `npm run test:browser` | Playwright 多视口（`320px` ~ `1440px`）UI 与无障碍回归 | 3 个测试集 |
| `npm run test:integration` | 隔离 PocketBase + 内存 SMTP 认证、分享与用量闭环 | 端到端集成 |
| `npm run test:math` | 可选：6 模式 23 道真机数学验收（`LIVE_GEOGEBRA=1` / `LIVE_LLM=1`） | 数学正确性 |

</details>

<details>
<summary><strong>❓ 展开查看：常见问题（FAQ）</strong></summary>

<br />

- **页面显示“模型未配置”怎么办？**
  登录后前往「账户设置 → 模型偏好」添加个人 OpenAI 兼容或 Anthropic 接口并设为默认模型。
- **深色模式下画板太亮怎么办？**
  点击画板右上角更多菜单（`⋮`），开启 **夜间柔和画布** 或 **黑板反色护眼**，瞬间切换暗色护眼画布。
- **画板加载超时或失败怎么恢复？**
  GeoGebra 脚本动态加载自官方 CDN；点击画板中央「重新加载」即可重试，当前对话与草稿不会丢失。
- **命令失败后自动修复会不会重复画已经成功的对象？**
  不会。系统遇首错即停，仅把修正后的失败命令和 `skipped` 队列发回画板。

</details>

<br />

## 演进路线图与参与贡献

- [x] 六大数学计算模式全量接入、前置策略校验与实测值防心算
- [x] 多步 Tool Calling 增量自愈、深度思考切换与教学样式 / 动点控制
- [x] 多图 / PDF / 文本附件栏、大图预览轮播、多格式导出与二维码只读分享
- [x] 精密光学设计系统（双主题 + 黑板反色）、首页三合一交互实验室与全局 `Ctrl/⌘ + K` 命令面板
- [ ] 作图步骤时间轴回放播放器（逐步演示每条构造动画）
- [ ] GeoGebra 静态核心资源可选本地镜像与离线缓存
- [ ] 课堂合集与题目模板库云端分享广场

欢迎提交 [Issue](https://github.com/Scudlen7/AIGeoGebra/issues) 或发起 Pull Request：Fork 本仓库 → 创建 `feat/*` 分支 → 跑通 `npm test && npm run build && npm run test:browser` → 提交 PR。

<p align="left">
  <a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
  </a>
</p>

## 开源协议与致谢

本项目基于 **[MIT License](LICENSE)** 开源。感谢 [GeoGebra](https://www.geogebra.org/)、[SolidJS](https://www.solidjs.com/)、[Vite](https://vite.dev/)、[Vercel AI SDK](https://sdk.vercel.ai/)、[PocketBase](https://pocketbase.io/)、[KaTeX](https://katex.org/) 与 [Phosphor Icons](https://phosphoricons.com/) 等优秀开源项目。

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/footer-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/footer-light.svg">
    <img alt="AI GeoGebra — Precision Optical Atelier · MIT License" src="assets/readme/footer-light.svg" width="100%">
  </picture>
</p>

<p align="right"><sub><a href="#readme-top">↑ 返回顶部</a></sub></p>
