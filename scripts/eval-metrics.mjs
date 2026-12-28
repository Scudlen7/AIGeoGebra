// FROZEN VERIFIER RUNNER — DO NOT MODIFY DURING EVOLUTIONARY ITERATION ROUNDS.
// Computes the composite North Star Score:
//   north_star = 0.65 * agent_eval_score + 0.35 * eng_score
// and validates build + bundle + modularity metrics.

import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function linearScore(value, worst, target, minPts = 5, maxPts = 25) {
  if (value <= target) return maxPts
  if (value >= worst) return minPts
  const ratio = (worst - value) / (worst - target)
  return Math.round((minPts + ratio * (maxPts - minPts)) * 10) / 10
}

function lineCount(file) {
  return readFileSync(file, 'utf8').split(/\r?\n/).length
}

function walkFiles(dir, matcher) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full, matcher))
    else if (matcher(full)) out.push(full)
  }
  return out
}

const skipBuild = process.argv.includes('--no-build')
if (!skipBuild) {
  execSync('npm run build', { stdio: 'inherit' })
}

// 1. Run frozen agent eval
const evalRaw = execSync('node tests/eval/math-agent.eval.mjs --json', { encoding: 'utf8' })
const agentEval = JSON.parse(evalRaw)

// 2. Measure dist bundle metrics
const indexHtml = readFileSync('dist/index.html', 'utf8')
const assetRefs = [...indexHtml.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)].map(m => m[1])
let entryJsBytes = 0
let entryJsGzip = 0
let entryCssBytes = 0
let entryCssGzip = 0
for (const ref of assetRefs) {
  const full = path.join('dist/assets', ref)
  const buf = readFileSync(full)
  const gz = gzipSync(buf).byteLength
  if (ref.endsWith('.js')) { entryJsBytes += buf.byteLength; entryJsGzip += gz }
  if (ref.endsWith('.css')) { entryCssBytes += buf.byteLength; entryCssGzip += gz }
}
const distAssets = readdirSync('dist/assets')
const appChunk = distAssets.find(f => /^App-.*\.js$/.test(f))
const appChunkGzip = appChunk ? gzipSync(readFileSync(path.join('dist/assets', appChunk))).byteLength : 0

// 3. Measure source modularity
const tsFiles = walkFiles('src', f => /\.(ts|tsx)$/.test(f))
const cssFiles = walkFiles('src', f => /\.css$/.test(f))
const tsCounts = tsFiles.map(f => ({ file: path.relative('.', f).replace(/\\/g, '/'), lines: lineCount(f) }))
tsCounts.sort((a, b) => b.lines - a.lines)
const appLoc = lineCount('src/App.tsx')
const boardLoc = lineCount('src/board.ts')
const maxTsFile = tsCounts[0]
const totalSrcTsLoc = tsCounts.reduce((s, f) => s + f.lines, 0)
const totalCssLoc = cssFiles.reduce((s, f) => s + lineCount(f), 0)

const entryJsGzipKb = Math.round((entryJsGzip / 1024) * 100) / 100
const entryCssGzipKb = Math.round((entryCssGzip / 1024) * 100) / 100
const appChunkGzipKb = Math.round((appChunkGzip / 1024) * 100) / 100
const initialGzipKb = Math.round(((entryJsGzip + entryCssGzip) / 1024) * 100) / 100

// Engineering Quality Score (0-100):
// - Entry JS gzip KB: baseline ~82.6 kB (5 pts) -> target <= 45 kB (25 pts)
// - Entry CSS gzip KB: baseline ~21.6 kB (5 pts) -> target <= 14 kB (25 pts)
// - src/App.tsx LOC: baseline 1579 L (5 pts) -> target <= 650 L (25 pts)
// - src/board.ts LOC: baseline 885 L (5 pts) -> target <= 480 L (25 pts)
const jsScore = linearScore(entryJsGzipKb, 83, 45)
const cssScore = linearScore(entryCssGzipKb, 22, 14)
const appLocScore = linearScore(appLoc, 1580, 650)
const boardLocScore = linearScore(boardLoc, 885, 480)
const engScore = Math.round((jsScore + cssScore + appLocScore + boardLocScore) * 10) / 10

const northStar = Math.round((0.65 * agentEval.score + 0.35 * engScore) * 10) / 10

const report = {
  north_star: northStar,
  agent_eval_score: agentEval.score,
  agent_eval_passed: `${agentEval.passed}/${agentEval.total}`,
  agent_categories: agentEval.categories,
  agent_failed: agentEval.failed,
  eng_score: engScore,
  eng_breakdown: {
    entry_js_gzip_kb: entryJsGzipKb,
    entry_js_score: jsScore,
    entry_css_gzip_kb: entryCssGzipKb,
    entry_css_score: cssScore,
    app_chunk_gzip_kb: appChunkGzipKb,
    initial_total_gzip_kb: initialGzipKb,
    app_tsx_loc: appLoc,
    app_loc_score: appLocScore,
    board_ts_loc: boardLoc,
    board_loc_score: boardLocScore,
    max_ts_file: maxTsFile,
    total_src_ts_loc: totalSrcTsLoc,
    total_css_loc: totalCssLoc,
  },
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log('\n============================================================')
  console.log(` NORTH STAR SCORE : ${report.north_star} / 100`)
  console.log(`   Agent Eval (65%): ${report.agent_eval_score} / 100  (${report.agent_eval_passed} checks)`)
  console.log(`   Eng Quality(35%): ${report.eng_score} / 100`)
  console.log('------------------------------------------------------------')
  console.log(`   Entry JS (gzip) : ${entryJsGzipKb} kB  (${jsScore}/25)`)
  console.log(`   Entry CSS(gzip) : ${entryCssGzipKb} kB  (${cssScore}/25)`)
  console.log(`   App Chunk(gzip) : ${appChunkGzipKb} kB`)
  console.log(`   src/App.tsx LOC : ${appLoc} L    (${appLocScore}/25)`)
  console.log(`   src/board.ts LOC: ${boardLoc} L    (${boardLocScore}/25)`)
  console.log(`   Max TS File     : ${maxTsFile.file} (${maxTsFile.lines} L)`)
  console.log('============================================================')
  if (agentEval.failed.length) {
    console.log('\nOpen Agent Eval Failures:')
    for (const f of agentEval.failed) {
      console.log(`  ✗ ${f.id} (${f.weight} pts) ${f.title}`)
      console.log(`      ${f.error}`)
    }
  }
}
