# AI GeoGebra · Lean 结构化数学验证原型

[English](README.en.md) · [第一阶段实测报告](report.md) · [逐题数据](results.csv)

输入一条结构化命题，程序生成 Lean 4 定理和证明，检查 Lean 的返回结果及公理依赖。原型完全独立于线上 Agent。题目的中文描述用于缺少命题时的初步分流，**本阶段由人提供结构化输入**，尚未测试大模型的提取准确率。

## 本地运行

使用 Linux 或 Ubuntu WSL、Node.js 24、[Elan](https://lean-lang.org/install/linux/)、Git、curl、GNU time 和 coreutils。复用仓库已锁定的 Zod。在项目根目录运行，已有依赖时可跳过 `npm ci`。

```bash
npm ci
bash prototypes/lean/run.sh setup
bash prototypes/lean/run.sh test
bash prototypes/lean/run.sh bench
```

Windows 的 PowerShell 里给每条 Bash 命令加上 `wsl -d Ubuntu -- ` 前缀。脚本只在本地运行。首次准备会下载 [Lean 和 Mathlib 4.37.1](https://github.com/leanprover-community/mathlib4/releases/tag/v4.37.1) 的工具链和必要依赖。Lake 工作目录位于 Linux 的 `~/.cache/aiggb-lean/work`，设置了 `XDG_CACHE_HOME` 时跟随它。工具链由 Elan 管理。

## 验证一题

在 Bash 中运行下列两条命令。第一条检查全部实数解，第二条故意把增根放进解集。

```bash
echo '{"prompt":"求全部实数解","claim":{"kind":"solutions","domain":"real","equation":["sqrt",2,3],"roots":[3]}}' | bash prototypes/lean/run.sh
echo '{"prompt":"−1 也是解吗","claim":{"kind":"solutions","domain":"real","equation":["sqrt",2,3],"roots":[-1,3]}}' | bash prototypes/lean/run.sh
```

第二次应返回 `refuted` 和见证 `{"x":-1}`。它对应对原命题的否定证明。返回的 `statement` 是本次实际检查的 Lean 命题。

平面几何示例中，P 在以 AB 为直径的圆上且异于两个端点。去掉第一条构造约束，再保持相同坐标运行一次，会得到 `unknown`。

```bash
echo '{"prompt":"证明角 APB 是直角","claim":{"kind":"geometry","points":{"A":[-5,0],"B":[5,0],"P":[3,4]},"given":[["onDiameter","P","A","B"],["distinct","P","A"],["distinct","P","B"]],"goal":["rightAngle","A","P","B"]}}' | bash prototypes/lean/run.sh
```

## 输入和判断范围

| 类型 | 接受的输入 | Lean 实际检查的内容 |
| --- | --- | --- |
| `polynomial` | 实数域，`left`、`right` 和 `op`。表达式用整数、x、y 和最多 5 层 `[运算符,左,右]`，支持加减乘。比较符为 `=`、`>`、`>=` | 对所有实数 x、y 成立的关系，或其否定 |
| `solutions` | 实数域，`["quadratic",a,b,c]` 表示 ax²+bx+c=0，a≠0。`["sqrt",a,b]` 表示 √(ax+b)=x。`roots` 最多两个整数或半整数 | 原方程与所报解集双向等价，根式显式包含被开方数非负的条件 |
| `geometry` | 最多 6 个大写单字母点及整数坐标，最多 8 条前提和一个目标 | 平面坐标下的等式与不等式。先核对实例，再证明任意满足前提的实数坐标都满足结论，或用实例证明其否定 |

整数常量、系数和坐标在 −1000 到 1000 之间，候选根绝对值不超过 10000。几何关系的参数次序见 [cases.ts](cases.ts)。直角使用两条边非零和向量点积为零来表示。所有长度比较都使用距离平方。正向几何证明还需给出满足前提的实例，防止矛盾前提使任意结论自动成立。

- `proved` 表示指定命题已证明。`refuted` 表示否定命题已证明。候选反例必须经 Lean 检查。
- `unknown` 可能来自不支持的输入、坐标冲突、退化角、策略未能完成证明、超时或运行故障。具体见 `reason`。
- `skipped` 表示未给出命题，且中文指令符合普通任务的简易规则。其他缺失命题的请求返回 `unknown`。这里没有执行 GeoGebra，也没有评估自然语言分流准确率。
- 多项式反例搜索从 0、±1、±2 开始。遇到不等式时，再用有限差分估算一次函数零点或二次函数顶点，补充附近的候选值。几何只使用给定实例寻找反例。不保证发现所有错误。

命题、证明策略和定理名由程序控制，不执行输入中的 Lean 代码。每个进程限时 45 秒，只有正常退出、没有编译错误且目标定理的 [公理依赖](https://lean-lang.org/doc/reference/latest/Axioms/) 仅含 `propext`、`Classical.choice`、`Quot.sound` 的子集时才接受证明。此命令行原型没有面向公网的隔离与配额控制。

## 复核结果

`bench` 对 [固定的 36 题](cases.ts) 逐题运行三轮，生成 `.results/results.csv`、单题 Lean 源码和未通过的诊断。期望值只用于判分。复跑不会覆盖本目录已提交的实测数据。可用如下命令直接检查某份证明。

```bash
file="$PWD/prototypes/lean/.results/A05.lean"
cd "${XDG_CACHE_HOME:-$HOME/.cache}/aiggb-lean/work"
lake env lean "$file"
```
