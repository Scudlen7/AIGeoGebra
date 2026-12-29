<p align="center">
  <a href="https://47.123.3.22/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-en-dark.webp">
      <img src="assets/readme/hero-en-light.webp" width="100%" alt="AI GeoGebra · Put math in motion. A circle sweeps out a blue torus as it rotates 300° around the z-axis.">
    </picture>
  </a>
</p>

<p align="center">
  Describe a problem to <strong>AI GeoGebra</strong>, then drag a point to test your conjecture.
</p>

<p align="center">
  <strong><a href="https://47.123.3.22/">Live demo</a></strong> · <a href="#six-calculators">Examples</a> · <a href="#run-locally">Setup</a> · <a href="README.md">简体中文</a>
</p>

<picture>
  <source media="(max-width: 560px)" srcset="assets/readme/showcase-workbench-mobile.webp">
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-workbench-dark.webp">
  <img src="assets/readme/showcase-workbench-light.webp" width="100%" alt="A real guest session. The prompt and explanation appear beside a GeoGebra construction with diameter AB, point P on the circle and a 90° angle at P.">
</picture>

## What happens when P moves?

Open the [geometry board](https://47.123.3.22/try?mode=geometry). The interface and explanations are in Chinese. Once the board loads, paste this prompt and press <kbd>Enter</kbd>.

```text
Draw a circle with diameter AB.
Use A = (−4, 0) and B = (4, 0).
Place P at a trisection point
of the upper semicircle.
Draw triangle APB. Measure ∠APB
and explain the result.
```

The board measured **∠APB = 90°**. Was the trisection point special? Move P anywhere along the upper arc, keeping it away from A and B.

On the [home page](https://47.123.3.22/), select **圆中的直角 → 课堂演示**. Drag the orange point P or choose **自动演示** to compare the three angles. This demonstration runs without an account or a model call.

<p>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme/classroom-still.webp">
    <img src="assets/readme/classroom.webp" width="100%" alt="As P moves along the upper semicircle, one base angle grows while the other shrinks. The angle at P stays at 90°.">
  </picture>
</p>

<details>
<summary><strong>Why can we drop the trisection condition?</strong></summary>

Join O to P. Since OA = OP = OB, triangles AOP and BOP are both isosceles.

Let ∠PAB = α and ∠PBA = β. The equal base angles give ∠APO = α and ∠OPB = β, so ∠APB = α + β. The angles of triangle APB add up to 2(α + β) = 180°.

It follows that **∠APB = 90°**. The proof only needs AB to be a diameter and P to be a point on the circle distinct from A and B.

</details>

## Six calculators

Each link opens a guest calculator. The expected results come from the project's [math test cases](tests/math-cases.mjs).

| Calculator and sample prompt | Result |
| :--- | :--- |
| [Geometry](https://47.123.3.22/try?mode=geometry) · Mark the midpoint M of A(−2, 1) and B(4, 5). | M(1, 3) |
| [3D](https://47.123.3.22/try?mode=3d) · Draw the tetrahedron with vertices (0, 0, 0), (3, 0, 0), (0, 2, 0) and (0, 0, 3). Find its volume. | 3 |
| [Graphing](https://47.123.3.22/try?mode=graphing) · Plot y = x² and y = 2x − 1. Where do they meet? | Tangent at (1, 1) |
| [Probability](https://47.123.3.22/try?mode=probability) · What is the probability of exactly 6 heads in 10 fair coin tosses? | ≈ 20.51% |
| [Scientific](https://47.123.3.22/try?mode=scientific) · Evaluate sin(30°) + log₁₀(100). | 2.5 |
| [CAS](https://47.123.3.22/try?mode=cas) · Solve x² − 5x + 6 = 0 exactly. | x = 2 or 3 |

## From practice to the classroom

- **Bring a problem.** Type it, attach a screenshot or upload a PDF. On the home page, **带到画板** opens a draft you can edit before sending.
- **Pick up where you left off.** Guest sessions stay in the current browser. Once signed in, send the first message to save a new session to the cloud and resume it from the dashboard.
- **Teach from the construction.** Export a PNG or SVG, or save a handout as PDF in the print dialog. Saved sessions also support read-only links and QR codes.

<img src="assets/readme/mobile.webp" width="100%" alt="Mobile views of the interactive home page, geometry board and personal dashboard. The dashboard uses sample data.">

<details>
<summary><strong>Desktop sign-in and dashboard</strong></summary>

Adjust the twist on the sign-in page to see how straight lines form a curved surface. The dashboard lets you resume, filter, search and pin sessions. The dashboard below uses sample data.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-login-dark.webp">
  <img src="assets/readme/showcase-login-light.webp" width="100%" alt="Sign-in form next to an interactive ruled surface.">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-dashboard-dark.webp">
  <img src="assets/readme/showcase-dashboard-light.webp" width="100%" alt="Dashboard with the last construction, six calculator shortcuts, session history and usage.">
</picture>

</details>

> **Check before sharing.** Anyone with the link can see the conversation, the board and future updates. Remove personal information first. You can turn sharing off or reset the link at any time.

## How does the AI check a result?

In the example above, the model asked GeoGebra to construct the figure and read back the angle. Open **作图步骤** below the board to inspect the individual commands, their status and the measured values.

<img src="assets/readme/construction.svg" width="100%" alt="Three key operations. Draw a circle centered at O through A, place P on the circle, then read 90° from Angle(A, P, B).">

In this run, `SetValue` reported a failure in the first batch. The executor skipped the remaining `Polygon` and `Angle` commands. A second batch reused the existing circle and points, drew the triangle and measured 90°. Even when commands succeed, check that the construction matches the problem.

1. [Tool calls](src/chat.ts) let the model use `applyCommands` to run a batch or `inspectBoard` to read objects, definitions and values through the AI SDK.
2. After [validating the commands](src/policy.ts), the [executor](src/board-exec.ts) runs them in order. It stops the batch at the first failure and returns the error and object state.
3. The [command log](src/CommandLog.tsx) groups results by turn. When you [reopen a session](src/App.tsx), the app restores its GeoGebra XML snapshot if available.

## Run locally

Use Node.js 24 and npm to match [CI](.github/workflows/ci.yml).

```bash
git clone https://github.com/Scudlen7/AIGeoGebra.git
cd AIGeoGebra
npm ci
npm run dev -- --host 127.0.0.1
```

Open the URL printed by Vite, usually [127.0.0.1:5173](http://127.0.0.1:5173/). The four interactive home page examples work immediately. The calculators load GeoGebra components over the network.

- **Guest AI access.** Copy [`.env.example`](.env.example) to `.env`. Set `LLM_ENABLE_PLATFORM_MODELS=true` and supply `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL` for an OpenAI-compatible model that supports tool calls. Restart the dev server. Keep keys out of Git.
- **Accounts, cloud sessions and personal providers.** Follow the [development guide in Chinese](DEVELOPMENT.md) to configure PocketBase, server credentials and the encryption key.

<details>
<summary><strong>Tests and production build</strong></summary>

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

- `npm run test:integration` expects `PB_BINARY` to point to a PocketBase executable. CI uses version 0.40.4.
- `npm run test:math` skips online checks by default. Set `LIVE_GEOGEBRA=1` to run preset commands in real calculators. Setting `LIVE_LLM=1` sends requests to a live model and may incur charges.
- `npm run eval:math` checks 100 reference solutions in real GeoGebra without calling a model. The [paired benchmark report (Chinese)](tests/eval/benchmark.md) compares success rates, latency and token use with and without automatic recovery.
- `node tests/eval/compare.mjs` checks a second set of 100 reference solutions without model calls by default. The [agent version comparison (Chinese)](tests/eval/versions.md) separates regression results from paired results on new tasks and reviews explanations alongside the final constructions.
- `node tests/eval/compare.mjs --suite v3` checks the third set of 100 reference solutions without model calls by default. The [answer verification and stopping policy report (Chinese)](tests/eval/conclusions.md) compares accuracy, tool calls, token use and latency on 200 regression tasks and 100 new paired tasks.

</details>

[Open an issue](https://github.com/Scudlen7/AIGeoGebra/issues) or send a pull request. For construction bugs, include the calculator, a reproducible prompt and the relevant command log with private information removed.

The project code is [MIT licensed](LICENSE). The interface uses [SolidJS](https://www.solidjs.com/) and [KaTeX](https://katex.org/). [GeoGebra](https://www.geogebra.org/) provides the dynamic calculators.

<p align="center"><a href="https://47.123.3.22/"><img src="public/design/orbit.svg" width="38" alt="Open AI GeoGebra"></a></p>
