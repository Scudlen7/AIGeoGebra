<a id="readme-top"></a>

<div align="center">

[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<br />

<a href="https://github.com/Scudlen7/AIGeoGebra">
  <img src="public/design/mark.svg" alt="AI GeoGebra Logo" width="80" height="80">
</a>

<h3 align="center">AI GeoGebra</h3>

<p align="center">
  用一句自然语言，在真实 GeoGebra 画板上完成作图、函数探究、概率分析与符号计算。
  <br />
  <strong>简体中文</strong> &middot; <a href="README.en.md">English</a>
  <br />
  <br />
  <a href="https://47.123.3.22/"><strong>在线体验 »</strong></a>
  &middot;
  <a href="DEVELOPMENT.md">开发与部署文档</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">反馈问题</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">提出建议</a>
</p>

</div>

---

<!-- TABLE OF CONTENTS -->
<details>
  <summary>目录</summary>
  <ol>
    <li>
      <a href="#项目简介">项目简介</a>
      <ul>
        <li><a href="#六大数学模式">六大数学模式</a></li>
        <li><a href="#工作原理">工作原理</a></li>
      </ul>
    </li>
    <li><a href="#核心功能">核心功能</a></li>
    <li><a href="#典型使用示例">典型使用示例</a></li>
    <li><a href="#技术栈">技术栈</a></li>
    <li><a href="#后续规划">后续规划</a></li>
    <li><a href="#参与贡献">参与贡献</a></li>
    <li><a href="#开源协议">开源协议</a></li>
    <li><a href="#联系方式">联系方式</a></li>
    <li><a href="#致谢">致谢</a></li>
  </ol>
</details>

---

## 项目简介

**AI GeoGebra** 是一个面向数学教学、探究与演示场景的 Web 应用：左侧以自然语言与数学助手对话，右侧内嵌真实的 [GeoGebra](https://www.geogebra.org/) 计算器引擎。

传统 GeoGebra 功能强大，但英文命令与参数规则存在一定学习门槛；通用对话机器人又只能用文字“描述”图形，无法真正绘制并动态交互。AI GeoGebra 将二者结合：

- 你只需用中文描述几何关系、函数方程、概率分布或符号运算需求；
- AI 通过工具调用生成有序 GeoGebra 命令并在真实画板中实时执行；
- 画板执行结果与实测数值即时回传给 AI，出现语法或对象错误时自动诊断并修正，最后以清晰的中文步骤与 KaTeX 公式完成讲解。

### 六大数学模式

| 模式 | 内嵌计算器 | 典型能力 |
| :--- | :--- | :--- |
| **平面几何** | GeoGebra Geometry | 点、直线、线段、圆、多边形、切线、外心/垂心构造与坐标系显隐 |
| **空间几何（3D）** | GeoGebra 3D | 空间点线面、棱锥、棱柱、球、圆柱、圆锥、二元曲面与自由旋转观察 |
| **概率分布** | GeoGebra Classic（概率透视图） | 正态、t、卡方、F、二项、泊松等 15 类分布的区间概率、分位数与曲线联动 |
| **科学计算** | GeoGebra Scientific | 初等函数、根式、对数、阶乘、科学计数法，支持角度制 / 弧度制切换 |
| **函数绘图** | GeoGebra Graphing | 二维函数、方程、不等式图像绘制、参数滑块动态演示与曲线交点标注 |
| **符号计算（CAS）** | GeoGebra CAS | 方程精确求解、因式分解、表达式化简、符号求导、定积分与极限计算 |

### 工作原理

```mermaid
flowchart LR
  A["中文描述数学问题"] --> B["AI 助手 (多步 Tool Calling)"]
  B -->|"提交 GeoGebra 命令"| C["前置语法/策略诊断"]
  C -->|"实时执行"| D["真实 GeoGebra 画板"]
  D -->|"回传对象列表、实测值与报错"| B
  D -->|"手动拖拽/描点同步"| E["云端/本机 XML 快照持久化"]
  B -->|"结合实测值输出"| F["中文步骤说明 + KaTeX 公式"]
```

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 核心功能

- **多步工具调用与自动纠错**：模型按序提交命令，遇错即停并携带中文诊断原因自动修正，仅重试失败与未执行命令，不重复已成功的构造；同时自动拦截伪工具标记文本（如 DSML），保证输出整洁可靠。
- **画板实测值回传与防心算**：执行完成后，画板将对象定义与真实计算值（坐标、距离、角度、符号结果等）同步回传给模型，显著减少文字推导与画板图形不一致的算术幻觉。
- **教学样式与动态交互**：支持辅助线虚线、颜色、线宽、对象标签与动点动画控制；你在画板上手动拖拽顶点或新增对象后，可直接向 AI 追问新状态。
- **可折叠多轮命令记录**：画板下方按对话轮次归档已执行命令、结果值与诊断提示，支持一键复制与悬停高亮对应画板对象。
- **灵活的工作区与视图控制**：支持桌面端可拖拽分栏比例调节、可折叠历史会话侧栏、一键「居中适配」与「专注画板」全屏模式、浅色暖纸面 / 深色暖黑双主题及移动端自适应切换。
- **游客试用与云端同步**：访客可在 `/try` 即开即用（保存于浏览器本地）；注册登录后支持云端会话管理、完整画板 XML 快照恢复、用量统计，以及自主接入个人 OpenAI 兼容 / Anthropic 模型供应商。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 典型使用示例

打开 [在线体验](https://47.123.3.22/) 后，选择对应数学模块即可直接用中文提问：

- **平面几何**：`画三角形 ABC，A(0,0)、B(4,0)、C(1,3)，并作出 AB 边上的高和外接圆`
- **空间几何**：`画棱锥 ABCD，底面 A(0,0,0)、B(3,0,0)、C(1,2,0)，顶点 D(1,1,3)`
- **函数绘图**：`绘制二次函数 f(x) = a*x^2 + b*x + c，创建滑块 a、b、c，标出顶点和对称轴`
- **概率分布**：`标准正态分布，求小于 1.96 的概率`
- **科学计算**：`计算 30 度的正弦，再加上 log(100)`
- **符号计算（CAS）**：`求 x^2 - 5x + 6 = 0 的精确解，并对 x^3 + 2x 求导`

**常用快捷键**：`Enter` 发送 · `Shift + Enter` 换行 · `Ctrl / Cmd + Enter` 全局发送 · `Esc` 停止生成或退出专注画板。

> 本地启动、环境变量、PocketBase 联调、生产部署、核心模块设计与接口说明已独立整理，请查阅：
> **[开发与部署文档（DEVELOPMENT.md）](DEVELOPMENT.md)**

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 技术栈

[![SolidJS][SolidJS-badge]][SolidJS-url]
[![TypeScript][TypeScript-badge]][TypeScript-url]
[![Vite][Vite-badge]][Vite-url]
[![GeoGebra][GeoGebra-badge]][GeoGebra-url]
[![Vercel AI SDK][AISDK-badge]][AISDK-url]
[![KaTeX][KaTeX-badge]][KaTeX-url]
[![PocketBase][PocketBase-badge]][PocketBase-url]

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 后续规划

- [x] 六大数学计算模式（几何 / 3D / 概率 / 科学计算 / 绘图 / CAS）全量接入
- [x] 多步工具调用自愈、画板实测值回传与教学样式/动点控制
- [x] 完整画板 XML 快照持久化、多轮命令记录与悬停对象高亮
- [x] 个人模型供应商管理（OpenAI 兼容 / Anthropic）与用量统计工作台
- [ ] 画板自动视野适配与全端（桌面 / 窄屏）UI 细节打磨
- [ ] 工作区就地改名、多格式导出（PNG / SVG / PDF / JSON）与公开只读分享链接
- [ ] 题目截图多模态识图作图（OCR / Vision）与作图步骤回放播放器

完整进展与待讨论需求请查看 [Issues](https://github.com/Scudlen7/AIGeoGebra/issues)。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 参与贡献

欢迎通过 Issue 反馈问题、提出新功能建议，或直接提交 Pull Request 参与共建！

1. Fork 本仓库
2. 创建特性分支（`git checkout -b feat/your-feature`）
3. 参照 [开发与部署文档（DEVELOPMENT.md）](DEVELOPMENT.md) 完成本地开发与自动化测试
4. 提交变更（`git commit -m 'feat: add your feature'`）
5. 推送分支并发起 Pull Request

### 贡献者

<a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
</a>

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 开源协议

本项目基于 **MIT License** 开源，详见 [LICENSE](LICENSE)。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 联系方式

- 项目仓库：[https://github.com/Scudlen7/AIGeoGebra](https://github.com/Scudlen7/AIGeoGebra)
- 问题与建议：[GitHub Issues](https://github.com/Scudlen7/AIGeoGebra/issues)

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

---

## 致谢

- [GeoGebra](https://www.geogebra.org/)
- [SolidJS](https://www.solidjs.com/)
- [Vercel AI SDK](https://sdk.vercel.ai/)
- [PocketBase](https://pocketbase.io/)
- [KaTeX](https://katex.org/)
- [Phosphor Icons](https://phosphoricons.com/)
- [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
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
