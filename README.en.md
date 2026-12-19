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
  <strong>An Interactive Natural-Language Mathematics Studio</strong>
  <br />
  Describe a math problem — or drop images and PDFs — and watch AI construct, verify, and explain it live on a real GeoGebra canvas.
  <br />
  <br />
  <a href="README.md">简体中文</a> &middot; <strong>English</strong>
  <br />
  <br />
  <a href="https://47.123.3.22/"><strong>🌐 Live Demo »</strong></a>
  &middot;
  <a href="DEVELOPMENT.md"><strong>📘 Development Guide (中文)</strong></a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">🐛 Report Bug</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">💡 Request Feature</a>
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
<summary><strong>📑 Table of Contents (click to expand / collapse)</strong></summary>

- [✨ Why AI GeoGebra](#-why-ai-geogebra)
- [🧭 Six Calculator Modes](#-six-calculator-modes)
- [🧠 Architecture & Tool-Calling Loop](#-architecture--tool-calling-loop)
- [🚀 Key Features](#-key-features)
- [🎨 Design System & UX](#-design-system--ux)
- [⚡ Quick Start](#-quick-start)
- [⌨️ Shortcuts & Prompt Cheatsheet](#️-shortcuts--prompt-cheatsheet)
- [🧪 Verification & Test Matrix](#-verification--test-matrix)
- [🗺️ Roadmap](#️-roadmap)
- [❓ FAQ](#-faq)
- [🤝 Contributing](#-contributing)
- [📄 License & Acknowledgments](#-license--acknowledgments)

</details>

---

## ✨ Why AI GeoGebra

> [!NOTE]
> **AI GeoGebra** fuses natural-language reasoning with a genuine embedded [GeoGebra](https://www.geogebra.org/) engine: converse with a math assistant on the left while constructing, dragging, and verifying live mathematical objects on the right.

```diff
- Traditional GeoGebra: steep command-syntax learning curve for quick lessons and exploration
- Plain AI Chatbots: can only describe figures in prose without drawing, dragging, or measuring
+ AI GeoGebra: natural language / images / PDFs → ordered commands → live canvas → self-healing
+ Classroom-ready: light drafting & dark blackboard modes, presentation scale, exports, QR sharing
```

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🧭 Six Calculator Modes

Each mode maintains isolated sessions, tailored command policies, and static pre-flight diagnostics:

| Mode | Official Engine | Core Capabilities | Sample Prompt |
| :--- | :---: | :--- | :--- |
| **Geometry** | `Geometry` | Points, lines, circles, polygons, tangents, centers, toggleable axes | `Draw triangle ABC with A(0,0), B(4,0), C(1,3) and its altitude on AB` |
| **3D** | `3D` | 3D points, planes, pyramids, prisms, spheres, cylinders, cones, surfaces | `Construct pyramid ABCD with base A(0,0,0), B(3,0,0), C(1,2,0) and apex D(1,1,3)` |
| **Probability** | `Classic (B)` | 15 continuous & discrete distributions with shaded intervals & quantiles | `Standard normal distribution: find P(Z <= 1.96)` |
| **Scientific** | `Scientific` | Elementary functions, roots, logs, factorials, degree/radian toggle | `Compute sin(30°) + log(100)` |
| **Graphing** | `Graphing` | 2D functions, equations, inequalities, sliders, curve intersections | `Explore y=a(x-1)² with slider a` |
| **CAS** | `CAS` | Exact solving, factoring, simplifying, derivatives, integrals, limits | `Solve x² - 5x + 6 = 0 exactly` |

> [!TIP]
> Jump straight into any mode with a prefilled example from the landing page, `/help`, or the global Command Palette (<kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd>).

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🧠 Architecture & Tool-Calling Loop

```mermaid
flowchart LR
  A["Prompt / Images / PDF"] --> B["AI Assistant (AI SDK v6 Tool Calling)"]
  B -->|"Ordered GeoGebra Commands"| C["Static Policy & Syntax Diagnostics"]
  C -->|"Execute Live"| D["Real GeoGebra Engine"]
  D -->|"Measured Values & Errors"| B
  D -->|"Manual Drag / Edit Events"| E["Cloud / Local XML Snapshot Sync"]
  B -->|"Grounded in Board Values"| F["Step-by-Step Explanation + KaTeX"]
```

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
  W-->>U: Highlight objects, archive command log & sync snapshot
```

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🚀 Key Features

| Area | Highlights | Status |
| :--- | :--- | :---: |
| **Self-Healing Tool Loop** | Multi-step tool calling, stop-on-first-error, retry only failed steps, strip stray DSML markup | ✅ |
| **Board-Grounded Math** | Coordinates, lengths, angles, areas, and CAS results are read directly from GeoGebra | ✅ |
| **Live Thinking Trace** | Toggleable deep-thinking mode with live streaming progress, step count, and elapsed time | ✅ |
| **Multi-Attachment Strip** | Up to 6 PNG/JPEG/WebP images, text/scanned PDFs, and text/LaTeX files with preview carousel | ✅ |
| **Command Palette (`⌘K`)** | Keyboard-first search across actions, modes, recent cloud sessions, exports, and themes | ✅ |
| **Exports & QR Sharing** | Download `PNG`, `SVG`, printable `PDF` handout, `JSON` archive, or QR-enabled read-only share links | ✅ |
| **Dashboard & History** | AI auto-titling, inline rename, pinning, topic filters, list / zero-orphan bento thumbnail wall | ✅ |
| **Classroom Controls** | Dashed auxiliary lines, animations, fit view, focus board, and clean presentation text scale | ✅ |
| **BYO Model Providers** | 20+ presets (OpenAI-compatible & Anthropic), `AES-256-GCM` server encryption & SSRF protection | ✅ |
| **Guest & Cloud Auth** | Local `/try` mode; cloud sync queue with 30-min idle / 8-hour hard session expiry | ✅ |

> [!IMPORTANT]
> **Security First**: Personal API keys are never returned to the browser. They are sealed server-side with `AES-256-GCM` (bound to user and endpoint AAD), restricted to standard-port public HTTPS hosts without redirects, and all model output passes through `DOMPurify`.

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🎨 Design System & UX

Built on the **Precision Optical Atelier** design system:

- **Dual Optical Themes**: Light drafting-paper grid (`#f4f7f9`) with architectural teal (`#0b6e75`) and warm brass (`#b96e0e`) accents; dark observatory slate (`#091119`) with luminous mint (`#4dd8c8`), plus **Soft Canvas** and **Blackboard Invert** toggles for comfortable night sessions.
- **Interactive Landing Lab**: Three live SVG demos (Thales' theorem with draggable point `P`, parabola-line discriminant Δ intersections, and shaded normal distribution CDF) work instantly without loading the external applet.
- **Crafted Browser Surfaces**: Unified Phosphor-style SVG icon set across the whole app, thin themed scrollbars, `tabular-nums` alignment, and smooth responsive layouts from `320px` to `1440px+`.

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## ⚡ Quick Start

> [!WARNING]
> **Requirements**: `Node.js ≥ 20.19`, `PocketBase 0.40.4` (for accounts, cloud sessions, usage, and personal providers), and network access to `https://www.geogebra.org/`.

```bash
git clone https://github.com/Scudlen7/AIGeoGebra.git
cd AIGeoGebra
npm install
cp .env.example .env
npm run dev
```

Sign in and add a provider under **Settings → Model Preferences → Custom Model Providers** to start constructing. Full PocketBase, environment variable, EdgeOne Pages deployment, and API documentation is maintained in **[DEVELOPMENT.md (中文)](DEVELOPMENT.md)**.

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## ⌨️ Shortcuts & Prompt Cheatsheet

| Shortcut | Scope | Action |
| :--- | :---: | :--- |
| <kbd>Enter</kbd> | Composer | Send message |
| <kbd>Shift</kbd> + <kbd>Enter</kbd> | Composer | Insert newline |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> | Workbench | Global send |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> | Global | Open Command Palette |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>B</kbd> | Desktop | Toggle sidebar |
| <kbd>Esc</kbd> | Global | Stop generation, close dialog, or exit Focus Board |

<details>
<summary><strong>📝 Sample Prompts Across All Six Modes</strong></summary>

- **Geometry**: Draw triangle `ABC` with `A(0,0)`, `B(5,0)`, `C(1,4)` and construct its circumcircle and circumcenter.
- **3D**: Construct plane `ABC` (`A(0,0,0), B(3,0,0), C(0,3,1)`) and line `PQ` (`P(0,0,3), Q(3,3,0)`), mark their intersection.
- **Graphing**: Create sliders `a`, `b`, plot `f(x) = a(x-b)²`, and explain the effect of each parameter.
- **Probability**: Standard normal `Z ~ N(0,1)` — calculate `P(-1.96 <= Z <= 1.96)`.
- **Scientific**: Evaluate `(2.5 × 10^3) × (3.2 × 10^-1)`.
- **CAS**: Differentiate `f(x) = x³ + 2x` and integrate `2x` from `0` to `1`.

</details>

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🧪 Verification & Test Matrix

| Command | Description | Coverage |
| :--- | :--- | ---: |
| `npm run build` | Strict `tsc --noEmit` check + Vite production bundle | Full app |
| `npm test` | `node:test` suite (state, snapshots, policy, probability, proxy, attachments) | 101+ tests |
| `npm run test:browser` | Playwright E2E across `320px` – `1440px` viewports | 3 specs |
| `npm run test:integration` | Isolated PocketBase + in-memory SMTP auth/share/usage suite | E2E |
| `npm run test:math` | Optional 6-mode, 23-case live math verification (`LIVE_GEOGEBRA=1` / `LIVE_LLM=1`) | Math |

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🗺️ Roadmap

- [x] All 6 calculator modes (Geometry / 3D / Probability / Scientific / Graphing / CAS)
- [x] Multi-step self-healing tool calling, measured-value grounding & pedagogical styling
- [x] Multi-attachment images/PDFs/text, preview modal & live deep-thinking trace
- [x] Precision Optical Atelier design system, dual themes & blackboard invert mode
- [x] Multi-tab interactive landing showcase, zero-orphan bento wall & interactive `/help`
- [x] Global `Ctrl/⌘ + K` Command Palette, one-click reply & code copy, inline rename
- [x] PNG / SVG / PDF / JSON exports & QR read-only share links
- [ ] Step-by-step construction playback timeline
- [ ] Optional local mirror / offline cache for GeoGebra assets
- [ ] Shared classroom collections & template gallery

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## ❓ FAQ

<details>
<summary><strong>Q1: Why do I see “model not configured”?</strong></summary>

Go to **Settings → Model Preferences → Custom Model Providers**, add an OpenAI-compatible or Anthropic provider with your own API key, and set a default model.
</details>

<details>
<summary><strong>Q2: Is the canvas too bright in dark mode?</strong></summary>

Open the board menu (`⋮`) in the stage toolbar and toggle **Soft Canvas** or **Blackboard Invert** for comfortable night-time contrast.
</details>

<details>
<summary><strong>Q3: Will auto-correction duplicate objects that already succeeded?</strong></summary>

No — execution halts on the first failed step and retries only the corrected failure and subsequent `skipped` commands.
</details>

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 🤝 Contributing

1. Fork the repository
2. Create your branch: `git checkout -b feat/your-feature`
3. Verify locally with `npm test && npm run build && npm run test:browser`
4. Commit and open a Pull Request

### Contributors

<a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
</a>

<p align="right">(<a href="#readme-top">⬆️ back to top</a>)</p>

---

## 📄 License & Acknowledgments

Distributed under the **MIT License**. See [LICENSE](LICENSE).

Thanks to [GeoGebra](https://www.geogebra.org/), [SolidJS](https://www.solidjs.com/), [Vite](https://vite.dev/), [Vercel AI SDK](https://sdk.vercel.ai/), [PocketBase](https://pocketbase.io/), [KaTeX](https://katex.org/), [Phosphor Icons](https://phosphoricons.com/), [NameThatUI](https://namethatui.com/), [guodongxiaren/README](https://github.com/guodongxiaren/README), and [Best-README-Template](https://github.com/othneildrew/Best-README-Template).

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
