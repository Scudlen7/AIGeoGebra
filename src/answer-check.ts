import { numericValue } from './probability'
import type { GgbObject } from './types'

const decimal = /^[+-]?\d+(?:\.\d+)?$/

function arithmetic(term: string) {
  const expression = term.replace(/−/g, '-').replace(/\\(?:cdot|times)|×/g, '*')
    .replace(/\^\{([+-]?\d+)\}/g, '^($1)')
    .replace(/\\sqrt\{([\d.()\s+*/^-]+)\}/g, (_, arg) => '(' + Math.sqrt(numericValue(arg) ?? NaN) + ')')
    .replace(/\\ln\s*(\([\d./+ -]+\)|\d+(?:\.\d+)?(?=\s*\}))/g,
      (_, arg) => '(' + Math.log(numericValue(arg) ?? NaN) + ')')
    .replace(/\\[dt]?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
  return /^[\d.()\s+*/^-]+$/.test(expression) ? numericValue(expression) : null
}

function rounding(text: string) {
  const digits = decimal.test(text) && text.split('.')[1]?.length
  return digits ? 0.5 * 10 ** -digits : 0
}

function differs(left: string, right: string, approx: boolean) {
  const actual = arithmetic(left)
  const stated = arithmetic(right)
  if (actual === null || stated === null) return false
  const tolerance = Math.max(rounding(right), 1e-10 * Math.max(1, Math.abs(stated)),
    approx ? 0.001 * Math.abs(stated) : 0, approx && /^[+-]?\d+$/.test(right) ? 0.5 : 0)
  return Math.abs(actual - stated) > tolerance + rounding(left)
}

function coordinates(value: string) {
  const coords = value.match(/^\(([^()]+)\)$/)?.[1].replace(/\\,/g, '').split(',').map(s => s.trim())
  return coords?.every(c => decimal.test(c)) ? coords : undefined
}

export function answerConflicts(answer: string, objects: GgbObject[]) {
  const readings = new Map<string, string | null>()
  const points = new Map<string, string>()
  for (const { name, type, command, value } of objects) {
    if (!value || !/^[A-Za-z]\w*$/.test(name)) continue
    if (type === 'point') points.set(name, value)
    if (type !== 'numeric' || !decimal.test(value) || !Number.isFinite(Number(value))) continue
    readings.set(name, value)
    const call = command.replace(/\s/g, '')
    if (/^[a-zA-Z]\w*\([+-]?\d+(?:\.\d+)?\)$/.test(call)) {
      readings.set(call, readings.has(call) ? null : value)
    }
  }
  const conflicts = new Set<string>()
  for (const sentence of answer.split(/[。；，\n]/)) {
    if (/设|令|如果|若|当|反例|错误|此前|原先|上次|之前|试取|检验|不(?:符合|满足)/.test(sentence)) continue
    if (/[\d})]\s*\$+\s*(?:[a-zA-Z%％°:：时]|[毫厘分千公]?[米升克瓦秒])/.test(sentence)) continue
    for (const part of sentence.split(/\$+|\\(?:geq?|leq?|Rightarrow|q?quad)|[<>≤≥;]/)) {
      const equation = part.trim().replace(/[.,]$/, '')
      if (equation.length > 240 || equation.includes('&')) continue
      const terms = equation.split(/\s*(=|≈|\\approx)\s*/)
      if (terms.length < 3) continue
      const key = terms[0].replace(/\s/g, '')
      const reading = readings.get(key)
      const point = points.get(key)
      if (point && terms.length === 3) {
        const coords = coordinates(point)
        const stated = coordinates(terms[2])
        if (coords && stated && coords.length === stated.length && coords.some((c, i) => differs(c, stated[i], terms[1] !== '='))) {
          conflicts.add('$' + key + '$ 的坐标为 ' + point + '，与 $' + terms[2] + '$ 不符。')
        }
      }
      if (conflicts.size >= 3) return [...conflicts]
      if (equation.includes(',')) continue
      for (let i = 2; i < terms.length; i += 2) {
        const claim = terms[i]
        const approx = terms[i - 1] !== '='
        // A substitution can contain rounded inputs. Compare the evaluated conclusion.
        if (!decimal.test(claim) && !/^-?(?:\d+\/\d+|\\[dt]?frac\{\d+\}\{\d+\}|\\sqrt\{\d+\})$/.test(claim)) continue
        if (reading && differs(reading, claim, approx)) {
          conflicts.add('$' + key + '$ 的读数为 ' + reading + '，与 $' + claim + '$ 不符。')
        }
        const left = terms[i - 2]
        if (differs(left, claim, approx)) {
          conflicts.add('$' + left + '$ 的值约为 ' + Number(arithmetic(left)!.toPrecision(12)) + '，与 $' + claim + '$ 不符。')
        }
        if (conflicts.size >= 3) return [...conflicts]
      }
    }
  }
  return [...conflicts]
}
