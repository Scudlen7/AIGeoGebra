<a id="readme-top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-en-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/hero-en-light.webp">
  <img alt="AI GeoGebra — Interactive Natural-Language Mathematics Studio" src="assets/readme/hero-en-light.webp" width="100%">
</picture>

<br />

<p>
  <a href="README.md">简体中文</a> &nbsp;·&nbsp; <strong>English</strong>
  &nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="https://47.123.3.22/"><strong>🌐 Live Demo</strong></a>
  &nbsp;·&nbsp;
  <a href="#-quick-start"><strong>⚡ Quick Start</strong></a>
  &nbsp;·&nbsp;
  <a href="DEVELOPMENT.md"><strong>📘 Dev Guide (中文)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new"><strong>🐛 Report Issue</strong></a>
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
    <img alt="AI GeoGebra live workbench constructing the circumcircle of right triangle ABC" src="assets/readme/showcase-workbench-light.webp" width="100%">
  </picture>
  <br />
  <sub>Live capture from <code>47.123.3.22</code>: natural-language prompt → ordered GeoGebra commands → board-grounded measurements (<code>O(2, 1.5)</code>, radius <code>OB = 2.5</code>, hypotenuse <code>BC = 5</code>), showcased in both Light Drafting Paper and Dark Observatory Slate themes.</sub>
</p>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## Why AI GeoGebra

> Converse with a math assistant on the left while constructing, dragging, and verifying live objects on a genuine embedded **[GeoGebra](https://www.geogebra.org/)** engine on the right.

<table width="100%">
  <thead>
    <tr>
      <th width="33%" align="left">Traditional Math Software</th>
      <th width="33%" align="left">Plain AI Chatbots</th>
      <th width="34%" align="left">✦ AI GeoGebra</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Steep command-syntax learning curve slows down quick classroom demos and student exploration.</td>
      <td valign="top">Can only describe figures in prose — no draggable canvas, no live geometry, and frequent mental-math drift.</td>
      <td valign="top"><strong>Prompt / images / PDFs</strong> → ordered live commands → <strong>incremental self-healing</strong> → <strong>board-grounded values</strong>, exports &amp; QR sharing.</td>
    </tr>
  </tbody>
</table>

<br />

<table>
  <tr>
    <td width="58%" valign="middle">
      <img src="assets/readme/lab-thales-dark.gif" alt="Interactive landing math lab demonstrating Thales' theorem" width="100%">
    </td>
    <td width="42%" valign="middle">
      <h3>Zero-Wait Interactive Math Lab</h3>
      <p>Before signing in — or even loading the external applet — try <strong>3 draggable live SVG labs</strong> right on the landing page:</p>
      <ul>
        <li><strong>Thales' Theorem</strong>: drag point <code>P</code> on the semicircle to watch central angle <code>θ</code>, inscribed angle, and chord ratios update live</li>
        <li><strong>Discriminant Intersections</strong>: tune parabola curvature <code>a</code> and line slope <code>k</code> to explore <code>Δ</code></li>
        <li><strong>Normal CDF</strong>: scrub critical value <code>z</code> to shade left/right tails and density in real time</li>
      </ul>
      <p><a href="https://47.123.3.22/"><strong>Launch Live Demo →</strong></a></p>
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

## Six Calculator Modes

Each mode maintains isolated sessions, tailored command policies, and static pre-flight diagnostics — launch any sample straight from `/`, `/help`, or the <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> Command Palette:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/modes-en-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/modes-en-light.svg">
    <img alt="Six AI GeoGebra calculator modes: Geometry, Spatial 3D, Probability, Scientific, Graphing, Symbolic CAS" src="assets/readme/modes-en-light.svg" width="100%">
  </picture>
</p>

<details>
<summary><strong>📝 Sample Prompts Across All Six Modes</strong></summary>

<br />

| Mode | Official Engine | Sample Prompt |
| :--- | :---: | :--- |
| **Geometry** | `Geometry` | `Draw triangle ABC with A(0,0), B(5,0), C(1,4) and construct its circumcircle and circumcenter.` |
| **Spatial 3D** | `3D` | `Plot the paraboloid f(x, y) = x^2 + y^2 and explain its symmetry.` |
| **Probability** | `Classic (B)` | `Standard normal Z ~ N(0,1): calculate P(-1.96 <= Z <= 1.96).` |
| **Scientific** | `Scientific` | `Compute sin(30°) + cos(60°) + log(100) step by step.` |
| **Graphing** | `Graphing` | `Plot y = x² and y = 2x + 3, mark their intersections, and solve.` |
| **Symbolic CAS** | `CAS` | `Differentiate f(x) = x³ + 2x and evaluate ∫₀¹ 2x dx.` |

</details>

<br />

## Visual Gallery

### Four Live GeoGebra Engines in Production

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-gallery-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-gallery-light.webp">
    <img alt="Live GeoGebra outputs across 3D, Graphing, Probability, and CAS" src="assets/readme/showcase-gallery-light.webp" width="100%">
  </picture>
</p>

### Responsive Multi-Device, Command Palette & Dashboard

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-landing-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-landing-light.webp">
        <img alt="Desktop and 390px mobile responsive landing page" src="assets/readme/showcase-landing-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>Desktop + Mobile Responsive</strong> · Tuned from <code>320px</code> phones to <code>1440px+</code> displays</sub></p>
    </td>
    <td width="50%" valign="top">
      <img alt="Global Ctrl/Cmd + K command palette" src="assets/readme/showcase-palette-dark.webp" width="100%">
      <p align="center"><sub><strong>Command Palette (<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>)</strong> · Search sessions, switch modes, export &amp; toggle theme</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-dashboard-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-dashboard-light.webp">
        <img alt="AI GeoGebra dashboard with usage metrics and 7-day request chart" src="assets/readme/showcase-dashboard-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>Workbench Dashboard</strong> · Usage metrics, 7-day activity chart, list &amp; thumbnail-wall views, topic filters, pinning, and 5-second undo delete</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><strong>🎨 Preview: Liquid-Glass Auth Screen (Light &amp; Dark)</strong></summary>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/showcase-login-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/showcase-login-light.webp">
    <img alt="Liquid-glass authentication screen" src="assets/readme/showcase-login-light.webp" width="100%">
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

## Architecture & Self-Healing Loop

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/arch-en-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/arch-en-light.svg">
    <img alt="AI GeoGebra system architecture and incremental self-healing loop" src="assets/readme/arch-en-light.svg" width="100%">
  </picture>
</p>

<details>
<summary><strong>📐 Mermaid Tool-Calling Sequence Diagram</strong></summary>

<br />

```mermaid
sequenceDiagram
  autonumber
  actor U as User / Educator
  participant W as AI GeoGebra Workbench
  participant L as Secure Proxy / LLM
  participant G as GeoGebra Engine

  U->>W: Submit prompt or attach images / PDF
  W->>L: Send context + recent board objects (up to 80)
  L-->>W: Call applyCommands with ordered commands
  W->>G: Validate & run sequentially (up to 24 per batch)
  alt First error or undefined (?) result
    G-->>W: Stop at failure, mark remaining skipped
    W->>L: Return structured diagnostics & succeeded objects
    L-->>W: Retry only failed & skipped commands
    W->>G: Execute corrected commands
  end
  G-->>W: Return exact measured values
  L-->>W: Stream explanation grounded in real values + KaTeX
  W-->>U: Highlight objects, log steps & sync XML snapshot
```

</details>

<br />

## Engineering Highlights

<table width="100%">
  <tr>
    <td width="33%" valign="top">
      <h4>🔁 Incremental Self-Healing</h4>
      <p>Vercel AI SDK v6 multi-step tool calling (<code>stepCountIs(6)</code>) halts on first error and retries only failed &amp; <code>skipped</code> commands, while stripping stray DSML / <code>tool_call</code> tags.</p>
    </td>
    <td width="33%" valign="top">
      <h4>🎯 Board-Grounded Math</h4>
      <p>Coordinates, lengths, angles, areas, and CAS results are read directly from GeoGebra <code>value</code> fields, paired with low temperature (<code>0.2</code>) and an 80-object recent-first context.</p>
    </td>
    <td width="34%" valign="top">
      <h4>📎 Multimodal Strip</h4>
      <p>Drag, paste, or upload up to <strong>6 attachments</strong> (<code>PNG/JPEG/WebP</code>, text/scanned <code>PDF</code>, and <code>TXT/MD/CSV/JSON/TEX</code>) with a full preview carousel.</p>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h4>🎓 Classroom &amp; Exports</h4>
      <p>Dashed/color/thickness/animation controls, fit view, focus board, and Blackboard Invert mode; export <code>PNG</code>, <code>SVG</code>, printable <code>PDF</code> handouts, <code>JSON</code>, and QR read-only share links.</p>
    </td>
    <td width="33%" valign="top">
      <h4>🔐 20+ BYO Providers</h4>
      <p><strong>20 curated presets</strong> across OpenAI-compatible and Anthropic protocols; API keys are sealed server-side with <code>AES-256-GCM</code> + AAD and protected by public-HTTPS SSRF filtering.</p>
    </td>
    <td width="34%" valign="top">
      <h4>💾 Dual-Mode Storage</h4>
      <p>Local <code>/try</code> guest sandbox alongside PocketBase cloud sync (7 board listeners), <strong>30-min idle / 8-hour max</strong> session expiry, and <code>DOMPurify</code> output sanitization.</p>
    </td>
  </tr>
</table>

> [!IMPORTANT]
> **Security Boundary**: Personal API keys are never returned to the browser. Upstream requests allow only standard-port (443) public HTTPS hosts and block internal IPs and 3xx redirects.

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/divider-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/divider-light.svg">
    <img alt="" src="assets/readme/divider-light.svg" width="100%">
  </picture>
</p>

## Quick Start

> [!NOTE]
> **Requirements**: `Node.js ≥ 20.19`, `PocketBase 0.40.4` (for accounts, cloud sync, and encrypted BYO providers), and network access to `https://www.geogebra.org/`.

```bash
git clone https://github.com/Scudlen7/AIGeoGebra.git
cd AIGeoGebra
npm install
cp .env.example .env
npm run dev
```

Sign in and add a provider under **Settings → Model Preferences** to begin. For PocketBase setup, env vars, EdgeOne Pages deployment, and API endpoints, see **[DEVELOPMENT.md (中文)](DEVELOPMENT.md)**.

<br />

<details>
<summary><strong>⌨️ Keyboard Shortcuts</strong></summary>

<br />

| Shortcut | Scope | Action |
| :--- | :---: | :--- |
| <kbd>Enter</kbd> | Composer | Send message |
| <kbd>Shift</kbd> + <kbd>Enter</kbd> | Composer | Insert newline |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> | Workbench | Global send |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> | Global | Open Command Palette |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>B</kbd> | Desktop | Toggle sidebar |
| <kbd>Esc</kbd> | Global | Stop generation, close dialog, or exit Focus Board |

</details>

<details>
<summary><strong>🧪 Verification &amp; Test Matrix</strong></summary>

<br />

| Command | Description | Coverage |
| :--- | :--- | ---: |
| `npm run build` | Strict `tsc --noEmit` check + Vite production bundle | Full app |
| `npm test` | `node:test` unit suite (state, snapshots, policy, probability, proxy, attachments) | **101 / 101 pass** |
| `npm run test:browser` | Playwright E2E across `320px` – `1440px` viewports | 3 specs |
| `npm run test:integration` | Isolated PocketBase + in-memory SMTP auth/share/usage suite | E2E |
| `npm run test:math` | Optional 6-mode, 23-case live math verification (`LIVE_GEOGEBRA=1` / `LIVE_LLM=1`) | Math |

</details>

<details>
<summary><strong>❓ FAQ</strong></summary>

<br />

- **“Model not configured”?**
  Open **Settings → Model Preferences** and add an OpenAI-compatible or Anthropic provider with your own API key.
- **Canvas too bright in dark mode?**
  Open the board menu (`⋮`) in the stage toolbar and toggle **Soft Canvas** or **Blackboard Invert**.
- **Will self-healing duplicate already-created objects?**
  No — execution halts at the first failure and retries only the corrected command and remaining `skipped` queue.

</details>

<br />

## Roadmap & Contributing

- [x] All 6 calculator modes, static policy checks & board-grounded answers
- [x] Multi-step self-healing tool calling, toggleable thinking & classroom controls
- [x] Multimodal attachment strip, preview carousel, exports & QR read-only sharing
- [x] Precision Optical Atelier dual themes, landing math lab & `Ctrl/⌘ + K` Command Palette
- [ ] Step-by-step construction playback timeline
- [ ] Optional local mirror / offline cache for GeoGebra assets
- [ ] Shared classroom collections & template gallery

[Issues](https://github.com/Scudlen7/AIGeoGebra/issues) and PRs are welcome: Fork → branch `feat/*` → run `npm test && npm run build && npm run test:browser` → open a Pull Request.

<p align="left">
  <a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
  </a>
</p>

## License & Acknowledgments

Distributed under the **[MIT License](LICENSE)**. Thanks to [GeoGebra](https://www.geogebra.org/), [SolidJS](https://www.solidjs.com/), [Vite](https://vite.dev/), [Vercel AI SDK](https://sdk.vercel.ai/), [PocketBase](https://pocketbase.io/), [KaTeX](https://katex.org/), and [Phosphor Icons](https://phosphoricons.com/).

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/footer-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/readme/footer-light.svg">
    <img alt="AI GeoGebra — Precision Optical Atelier · MIT License" src="assets/readme/footer-light.svg" width="100%">
  </picture>
</p>

<p align="right"><sub><a href="#readme-top">↑ back to top</a></sub></p>
