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
  Describe a math problem in natural language and watch AI construct, compute, verify, and explain it live on a real GeoGebra board.
  <br />
  <a href="README.md">简体中文</a> &middot; <strong>English</strong>
  <br />
  <br />
  <a href="https://47.123.3.22/"><strong>View Demo »</strong></a>
  &middot;
  <a href="DEVELOPMENT.md">Development Guide (中文)</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">Report Bug</a>
  &middot;
  <a href="https://github.com/Scudlen7/AIGeoGebra/issues/new">Request Feature</a>
</p>

</div>

---

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#six-calculator-modes">Six Calculator Modes</a></li>
        <li><a href="#how-it-works">How It Works</a></li>
      </ul>
    </li>
    <li><a href="#key-features">Key Features</a></li>
    <li><a href="#usage-examples">Usage Examples</a></li>
    <li><a href="#built-with">Built With</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

---

## About The Project

**AI GeoGebra** is a web application built for mathematics teaching, exploration, and live demonstration. It pairs a natural-language math assistant on the left with a real embedded [GeoGebra](https://www.geogebra.org/) calculator engine on the right.

Traditional GeoGebra is powerful but requires memorizing exact command names and argument orders, while general-purpose chatbots can only describe figures in text without drawing or interacting with them. AI GeoGebra bridges the two:

- Describe geometry constructions, functions, probability distributions, or symbolic calculus problems in plain language;
- The LLM translates your intent into ordered GeoGebra commands via tool calling and executes them directly on the live canvas;
- Real computed values and diagnostics flow back from the board to the model, enabling automatic self-correction and accurate step-by-step explanations rendered with KaTeX.

### Six Calculator Modes

| Mode | Embedded Engine | Capabilities |
| :--- | :--- | :--- |
| **Geometry** | GeoGebra Geometry | Points, lines, segments, circles, polygons, tangents, circumcenters/orthocenters, toggleable axes & grid |
| **3D** | GeoGebra 3D | 3D points, planes, pyramids, prisms, spheres, cylinders, cones, bivariate surfaces with interactive rotation |
| **Probability** | GeoGebra Classic (Probability) | 15 distributions (Normal, t, Chi-Squared, F, Binomial, Poisson, etc.) with interval & quantile sync |
| **Scientific** | GeoGebra Scientific | Elementary functions, roots, logarithms, factorials, scientific notation with degree/radian toggle |
| **Graphing** | GeoGebra Graphing | 2D functions, equations, inequalities, dynamic sliders, and curve intersections |
| **CAS** | GeoGebra CAS | Exact equation solving, factoring, simplification, differentiation, integration, and limits |

### How It Works

```mermaid
flowchart LR
  A["Natural Language Prompt"] --> B["AI Assistant (Multi-step Tool Calling)"]
  B -->|"Submit GeoGebra Commands"| C["Static Syntax & Policy Diagnostics"]
  C -->|"Execute Live"| D["Real GeoGebra Board"]
  D -->|"Return Objects, Measured Values & Errors"| B
  D -->|"Sync Manual Edits"| E["Cloud / Local XML Snapshot Persistence"]
  B -->|"Grounded in Board Values"| F["Step-by-step Explanation + KaTeX"]
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Key Features

- **Multi-step Tool Calling & Self-Correction**: Commands execute sequentially and stop on the first error, feeding structured diagnostics back to the model so it fixes only failed and skipped steps without duplicating succeeded objects. Stray pseudo-tool markup (such as DSML) is automatically stripped and recovered.
- **Board-Grounded Values (Reduced Hallucinations)**: Executed object definitions and exact measured values (coordinates, lengths, angles, symbolic results) are returned to the model so explanations stay consistent with what is actually drawn.
- **Pedagogical Styling & Live Board Sync**: Supports dashed auxiliary lines, colors, line thickness, labels, and point animations. Manually dragging vertices or plotting points on the canvas immediately updates the context for follow-up questions.
- **Collapsible Multi-Turn Command History**: Commands are grouped by turn beneath the board with execution status, one-click copy, and hover highlighting of corresponding geometric objects.
- **Flexible Workspace & Dual Themes**: Features a resizable split pane, collapsible session sidebar, one-click Fit View & Focus Board mode, warm light / dark themes, and responsive narrow-screen layout.
- **Guest Trial & Cloud Accounts**: Try immediately in guest mode (`/try`, saved locally in the browser), or sign in for cloud session sync, full GeoGebra XML snapshot restore, usage tracking, and bring-your-own OpenAI-compatible or Anthropic model providers.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Usage Examples

Open the [Live Demo](https://47.123.3.22/), pick a calculator mode, and describe what you want to explore:

- **Geometry**: Draw triangle `ABC` with `A(0,0)`, `B(4,0)`, `C(1,3)`, construct its altitude on `AB` and its circumcircle.
- **3D**: Construct pyramid `ABCD` with base `A(0,0,0)`, `B(3,0,0)`, `C(1,2,0)` and apex `D(1,1,3)`.
- **Graphing**: Plot `f(x) = a*x^2 + b*x + c` with sliders `a`, `b`, `c`, and mark the vertex and axis of symmetry.
- **Probability**: Standard normal distribution — find `P(Z <= 1.96)`.
- **Scientific**: Compute `sin(30°) + log(100)`.
- **CAS**: Solve `x^2 - 5x + 6 = 0` exactly and differentiate `x^3 + 2x`.

**Keyboard Shortcuts**: `Enter` Send · `Shift + Enter` New line · `Ctrl / Cmd + Enter` Global send · `Esc` Stop generation or exit Focus Board.

> For local setup, environment variables, PocketBase integration, production deployment, module architecture, and HTTP API reference, please see:
> **[Development & Deployment Guide (DEVELOPMENT.md, 中文)](DEVELOPMENT.md)**

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Built With

[![SolidJS][SolidJS-badge]][SolidJS-url]
[![TypeScript][TypeScript-badge]][TypeScript-url]
[![Vite][Vite-badge]][Vite-url]
[![GeoGebra][GeoGebra-badge]][GeoGebra-url]
[![Vercel AI SDK][AISDK-badge]][AISDK-url]
[![KaTeX][KaTeX-badge]][KaTeX-url]
[![PocketBase][PocketBase-badge]][PocketBase-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Roadmap

- [x] All 6 calculator modes (Geometry / 3D / Probability / Scientific / Graphing / CAS)
- [x] Multi-step tool-calling self-correction, board value grounding, and pedagogical styling/animation
- [x] Full GeoGebra XML snapshot persistence, multi-turn command log, and hover object highlighting
- [x] Personal model provider management (OpenAI-compatible / Anthropic) and usage dashboard
- [ ] Automatic viewport fitting and desktop / narrow-screen UI polish
- [ ] In-workspace renaming, multi-format export (PNG / SVG / PDF / JSON), and read-only share links
- [ ] Multimodal problem screenshot recognition (OCR / Vision) and step-by-step construction playback

See the [open issues](https://github.com/Scudlen7/AIGeoGebra/issues) for a full list of proposed features and known issues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Contributing

Contributions are always welcome! Feel free to open an issue or submit a pull request.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feat/your-feature`)
3. Follow the [Development Guide (DEVELOPMENT.md)](DEVELOPMENT.md) to run local dev and automated tests
4. Commit your Changes (`git commit -m 'feat: add your feature'`)
5. Push to the Branch (`git push origin feat/your-feature`)
6. Open a Pull Request

### Top Contributors

<a href="https://github.com/Scudlen7/AIGeoGebra/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Scudlen7/AIGeoGebra" alt="Contributors" />
</a>

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Contact

- Repository: [https://github.com/Scudlen7/AIGeoGebra](https://github.com/Scudlen7/AIGeoGebra)
- Issues & Feedback: [GitHub Issues](https://github.com/Scudlen7/AIGeoGebra/issues)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Acknowledgments

- [GeoGebra](https://www.geogebra.org/)
- [SolidJS](https://www.solidjs.com/)
- [Vercel AI SDK](https://sdk.vercel.ai/)
- [PocketBase](https://pocketbase.io/)
- [KaTeX](https://katex.org/)
- [Phosphor Icons](https://phosphoricons.com/)
- [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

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
