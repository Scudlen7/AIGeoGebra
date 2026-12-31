# AI GeoGebra · Structured math verification with Lean

[中文](README.md) · [Phase 1 measurements (Chinese)](report.md) · [Raw results](results.csv)

This offline prototype compiles a structured claim into a Lean 4 statement and a proof attempt. It checks the result and the theorem's transitive axiom dependencies. Humans supplied the structured inputs. The tests do not measure translation from natural language, AI model quality or GeoGebra behavior.

## Run locally

Use Linux or Ubuntu on WSL, Node.js 24, [Elan](https://lean-lang.org/install/linux/), Git, curl, GNU time and coreutils. Run from the repository root. Skip the first command if the project's dependencies are already installed. The prototype reuses Zod.

```bash
npm ci
bash prototypes/lean/run.sh setup
bash prototypes/lean/run.sh test
bash prototypes/lean/run.sh bench
```

From PowerShell, prefix each Bash command with `wsl -d Ubuntu -- `. The setup uses [Lean and Mathlib 4.37.1](https://github.com/leanprover-community/mathlib4/releases/tag/v4.37.1). The Lake workspace lives in `${XDG_CACHE_HOME:-$HOME/.cache}/aiggb-lean/work` on the Linux filesystem.

## Check a claim

The first request proposes the complete solution set of √(2x+3)=x. The second includes an extraneous root.

```bash
echo '{"prompt":"Solve over the reals","claim":{"kind":"solutions","domain":"real","equation":["sqrt",2,3],"roots":[3]}}' | bash prototypes/lean/run.sh
echo '{"prompt":"Check both roots","claim":{"kind":"solutions","domain":"real","equation":["sqrt",2,3],"roots":[-1,3]}}' | bash prototypes/lean/run.sh
```

Expect `proved` followed by `refuted` with the witness `{"x":-1}`. The `statement` field identifies the exact proposition checked. A negative result requires a proof of the negation.

For the following geometry example, remove the first hypothesis and rerun with identical coordinates. Without the circle constraint, the verifier returns `unknown`.

```bash
echo '{"prompt":"Prove APB is a right angle","claim":{"kind":"geometry","points":{"A":[-5,0],"B":[5,0],"P":[3,4]},"given":[["onDiameter","P","A","B"],["distinct","P","A"],["distinct","P","B"]],"goal":["rightAngle","A","P","B"]}}' | bash prototypes/lean/run.sh
```

## Scope and limitations

- `polynomial` handles universal real equalities and inequalities. Use `left`, `op` (`=`, `>`, `>=`) and `right`, with integers, x, y and up to five nested binary operations using +, − or *. The witness search starts with 0, ±1 and ±2 per variable. For inequalities, it also probes near an estimated linear root or quadratic vertex. The search is incomplete.
- `solutions` handles `["quadratic",a,b,c]` for ax²+bx+c=0 with a≠0 and `["sqrt",a,b]` for √(ax+b)=x. At most two integer or half-integer roots with absolute value up to 10000 can be submitted. The formal goal checks both implications, including the square root's real domain.
- `geometry` accepts up to six points labeled A–Z, eight hypotheses and one goal. It checks an integer example and proves the universal real-coordinate implication, or uses the example as a counterexample. Right angles require two nonzero vectors and zero dot product. Length comparisons use squared distances. See [cases.ts](cases.ts) for the supported relations.
- Integer constants, coefficients and coordinates range from −1000 to 1000. An unsupported request, inconsistent example, degenerate angle, unfinished proof, timeout or tool failure returns `unknown` with a reason. When no claim is supplied, a small Chinese keyword check distinguishes requests missing a claim from ordinary `skipped` tasks.
- Only generated code runs. Each Lean invocation has a 45-second timeout. A proof requires a successful exit and [axiom dependencies](https://lean-lang.org/doc/reference/latest/Axioms/) limited to `propext`, `Classical.choice` and `Quot.sound`. This is a local CLI without public service isolation or quotas.

The benchmark repeats the same 36 cases three times. It writes per-case Lean sources, diagnostics and a fresh CSV under `.results/`. The tracked results remain unchanged. To check one generated source independently, run the following in Bash.

```bash
file="$PWD/prototypes/lean/.results/A05.lean"
cd "${XDG_CACHE_HOME:-$HOME/.cache}/aiggb-lean/work"
lake env lean "$file"
```
