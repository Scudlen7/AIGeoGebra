<p align="center">
  <a href="https://47.123.3.22/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-dark.webp">
      <img src="assets/readme/hero-light.webp" width="100%" alt="AI GeoGebra · 把数学题画出来。一个圆绕 z 轴旋转 300°，扫出蓝色的圆环曲面。">
    </picture>
  </a>
</p>

<p align="center">
  用中文描述题目，<strong>AI GeoGebra</strong> 帮你作图和测量。拖动图形，验证你的猜想。
</p>

<p align="center">
  <strong><a href="https://47.123.3.22/">在线体验</a></strong> · <a href="#六种画板">例题</a> · <a href="#本地运行">本地运行</a> · <a href="README.en.md">English</a>
</p>

<picture>
  <source media="(max-width: 560px)" srcset="assets/readme/showcase-workbench-mobile.webp">
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-workbench-dark.webp">
  <img src="assets/readme/showcase-workbench-light.webp" width="100%" alt="真实游客会话。左边是题目、作图结果和解释，右边的 GeoGebra 画板标出了直径 AB、圆上的点 P 和 90° 的圆周角。">
</picture>

## 换个位置，还是直角吗？

打开[平面几何画板](https://47.123.3.22/try?mode=geometry)，粘贴下面这道题。等画板加载完成，按 <kbd>Enter</kbd> 发送。

```text
已知 A(-4,0)、B(4,0)，
以 AB 为直径画圆 O。
在上半圆弧的三等分点处取点 P，
画三角形 APB，测量 ∠APB 并解释。
```

画板测得 **∠APB = 90°**。如果把 P 拖到上半圆弧的其他位置，避开 A 和 B，这个角会变吗？

在[首页](https://47.123.3.22/)选择 **圆中的直角 → 课堂演示**，拖动橙色点 P，或点「自动演示」。无需登录，也不调用模型。

<p>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme/classroom-still.webp">
    <img src="assets/readme/classroom.webp" width="100%" alt="课堂演示。点 P 沿上半圆移动，∠PAB 和 ∠PBA 一增一减，∠APB 始终为 90°。">
  </picture>
</p>

<details>
<summary><strong>为什么三等分这个条件可以去掉？</strong></summary>

连接 OP。因为 OA = OP = OB，所以 △AOP 和 △BOP 都是等腰三角形。

设 ∠PAB = α，∠PBA = β，那么 ∠APO = α，∠OPB = β。于是 ∠APB = α + β，整个三角形的内角和为 2(α + β) = 180°。

所以 **∠APB = 90°**。证明只用到了 AB 是直径、P 在圆上且不同于两个端点。

</details>

## 六种画板

点击模块名打开游客画板，再输入对应的题目。答案取自项目的[数学测试用例](tests/math-cases.mjs)。

| 模块与例题 | 答案 |
| :--- | :--- |
| [平面几何](https://47.123.3.22/try?mode=geometry) · 作 A(−2, 1)、B(4, 5)，标出线段 AB 的中点 M。 | M(1, 3) |
| [空间几何](https://47.123.3.22/try?mode=3d) · 画出以原点和 (3, 0, 0)、(0, 2, 0)、(0, 0, 3) 为顶点的三棱锥，求体积。 | 3 |
| [函数绘图](https://47.123.3.22/try?mode=graphing) · 画出 y = x² 和 y = 2x − 1，标出交点。 | 相切于 (1, 1) |
| [概率分布](https://47.123.3.22/try?mode=probability) · 抛一枚均匀硬币 10 次，恰好 6 次正面的概率是多少？ | 约 20.51% |
| [科学计算](https://47.123.3.22/try?mode=scientific) · 计算 sin(30°) + log₁₀(100)。 | 2.5 |
| [符号计算](https://47.123.3.22/try?mode=cas) · 求方程 x² − 5x + 6 = 0 的精确解。 | x = 2 或 3 |

## 从练习到课堂

- **输入题目**　可以打字、上传截图或 PDF。首页的「带到画板」会先填入草稿，确认后再发送。
- **下次继续**　游客记录保存在当前浏览器。登录后发送首条消息，新会话会保存到云端。
- **带进课堂**　导出 PNG、SVG，或打印为 PDF 讲义。已保存的会话可以生成只读链接和二维码。

<img src="assets/readme/mobile.webp" width="100%" alt="手机端的互动首页、GeoGebra 画板和个人工作台。工作台使用示例数据。">

<details>
<summary><strong>查看桌面端的登录页和个人工作台</strong></summary>

在登录页调整扭转角度，观察直线如何围成曲面。工作台可以继续上次的题目，也可以按模块筛选、搜索和置顶会话。下图使用示例数据。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-login-dark.webp">
  <img src="assets/readme/showcase-login-light.webp" width="100%" alt="登录页的表单和可旋转的直纹曲面。">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-dashboard-dark.webp">
  <img src="assets/readme/showcase-dashboard-light.webp" width="100%" alt="个人工作台的继续上次、六个模块入口、历史会话和用量概况。">
</picture>

</details>

> **分享前先检查内容。** 持有链接的人可以查看对话和画板，后续更新也会同步公开。移除个人信息后再分享，随时可以关闭或重置链接。

## AI 怎样用画板核对答案？

在圆周角这道题里，模型先让 GeoGebra 作图，再读取角度。展开工作区的「作图步骤」，能看到每条命令的执行状态和测量结果。

<img src="assets/readme/construction.svg" width="100%" alt="三个关键步骤。以 O 为圆心过 A 作圆，在圆上取 P，再用 Angle(A, P, B) 测得 90°。">

这次作图分了两批。第一批的 `SetValue` 返回失败，后面的 `Polygon` 和 `Angle` 被跳过。第二批沿用已有的圆和点，补画三角形并测得 90°。命令执行成功也要核对图形是否符合题意。

1. [模型调用工具](src/chat.ts)。AI SDK 通过 `applyCommands` 提交命令，用 `inspectBoard` 读取对象、定义和值。
2. [校验命令](src/policy.ts)后，[执行器](src/board-exec.ts)按顺序操作画板。遇到失败就停止这一批，返回错误和对象状态。
3. [作图步骤](src/CommandLog.tsx)按轮次保留记录。[重开会话](src/App.tsx)时，优先用 GeoGebra XML 快照恢复画板。

## 本地运行

使用 Node.js 24 和 npm，与 [GitHub Actions](.github/workflows/ci.yml) 的配置一致。

```bash
git clone https://github.com/Scudlen7/AIGeoGebra.git
cd AIGeoGebra
npm ci
npm run dev -- --host 127.0.0.1
```

打开 Vite 输出的地址，默认是 [127.0.0.1:5173](http://127.0.0.1:5173/)。首页四个互动例题可以直接使用。进入画板时，浏览器需要能加载 GeoGebra 的在线组件。

- **游客 AI 作图**　将 [`.env.example`](.env.example) 复制为 `.env`，设置 `LLM_ENABLE_PLATFORM_MODELS=true`，填写 `LLM_BASE_URL`、`LLM_API_KEY` 和 `LLM_MODEL`，选择支持工具调用的 OpenAI 兼容模型并重启开发服务器。不要提交密钥。
- **登录、云端会话和个人模型**　按[开发与部署文档](DEVELOPMENT.md)配置 PocketBase、服务端凭据和加密密钥。

<details>
<summary><strong>运行测试与生产构建</strong></summary>

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

- `npm run test:integration` 需要将 `PB_BINARY` 指向 PocketBase 可执行文件。CI 使用 0.40.4。
- `npm run test:math` 默认跳过在线测试。设置 `LIVE_GEOGEBRA=1` 可在真实画板上验证预设命令。设置 `LIVE_LLM=1` 会请求真实模型，可能产生费用。
- `npm run eval:math` 在真实画板上回放 100 道题的参考解，不请求模型。[百题配对评测](tests/eval/benchmark.md)记录了执行反馈与自动纠错带来的通过率变化、耗时和 Token 用量。
- `node tests/eval/compare.mjs` 回放第二套 100 题的参考解，默认不请求模型。[Agent 版本对比](tests/eval/versions.md)分别报告旧题回归和新题配对结果，另行核对文字解答与画板是否一致。
- `node tests/eval/compare.mjs --suite v3` 回放第三套 100 题的参考解，默认不请求模型。[数学结论校验与停止策略](tests/eval/conclusions.md)对比 200 道旧题和 100 道新题的联合通过率、工具调用、Token 和耗时。

</details>

欢迎[反馈问题](https://github.com/Scudlen7/AIGeoGebra/issues)或提交 PR。报告作图问题时，请附上模块、可复现的题目和脱敏后的作图步骤。

项目代码采用 [MIT 许可](LICENSE)。界面使用 [SolidJS](https://www.solidjs.com/) 和 [KaTeX](https://katex.org/)，动态画板由 [GeoGebra](https://www.geogebra.org/) 提供。

<p align="center"><a href="https://47.123.3.22/"><img src="public/design/orbit.svg" width="38" alt="打开 AI GeoGebra"></a></p>
