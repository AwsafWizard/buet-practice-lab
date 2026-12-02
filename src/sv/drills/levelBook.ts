// Level book "fill in the blanks": a whole page of a level book with cells left out, the way the textbook
// and the class quizzes set it ("some entries of the level book are missing — fill them in and apply the checks").
//
// Everything is worked in whole millimetres so the arithmetic is exact. A blank set is only used when every
// blank follows from the given entries by the book's own relations (rise/fall = previous − next reading,
// RL = previous RL ± rise/fall, HI = RL + BS, RL = HI − reading), so each puzzle has exactly one answer.

export type LbMethod = 'rf' | 'hi'
export type LbLevel = 'missing' | 'reduce'

export interface LbRow {
  stn: string
  remark: string
  bs?: number
  is?: number
  fs?: number
  /** rise (+) or fall (−) from the previous reading, rows after the first */
  rf?: number
  rl: number
  /** height of instrument, on rows that take a BS (BM and change points) */
  hi?: number
}

export interface LbTotals {
  sumBS: number
  sumFS: number
  sumRise: number
  sumFall: number
  /** ΣBS − ΣFS */
  dBSFS: number
  /** ΣRise − ΣFall */
  dRF: number
  /** last RL − first RL */
  dRL: number
}

export interface LbBook {
  method: LbMethod
  level: LbLevel
  rows: LbRow[]
  totals: LbTotals
  /** cell ids left blank in the table: 'bs:3', 'rf:4', 'rl:5', 'hi:0' … */
  blanks: string[]
  /** the order a student would find them, one line each (markdown) */
  steps: string[]
}

export type TotalKey = keyof LbTotals
/** the totals a method's check asks for, in order */
export const totalsFor = (m: LbMethod): TotalKey[] => (m === 'rf' ? ['sumBS', 'sumFS', 'sumRise', 'sumFall', 'dBSFS', 'dRF', 'dRL'] : ['sumBS', 'sumFS', 'dBSFS', 'dRL'])

/** mm → "1.235" */
export const m3 = (mm: number) => (mm / 1000).toFixed(3)
/** mm → "+0.420" / "−0.300" */
export const sg = (mm: number) => (mm >= 0 ? '+' : '−') + m3(Math.abs(mm))

type Kind = 'bs' | 'is' | 'fs' | 'rf' | 'rl' | 'hi'
const cell = (k: Kind, i: number) => `${k}:${i}`

/** value of a cell in the full book (mm), undefined when the row has no such cell */
export function cellValue(rows: LbRow[], id: string): number | undefined {
  const [k, s] = id.split(':') as [Kind, string]
  return rows[+s]?.[k]
}

/** the reading that ends row i's comparison (FS, else IS) and the one row i starts the next comparison with (BS, else IS) */
const endKind = (r: LbRow): Kind => (r.fs !== undefined ? 'fs' : 'is')
const startKind = (r: LbRow): Kind => (r.bs !== undefined ? 'bs' : 'is')

interface Eq {
  terms: { v: string; c: number }[]
  /** explain solving for `v`, given every other value */
  say: (v: string, val: (id: string) => number) => string
}

const NAME: Record<Kind, string> = { bs: 'BS', is: 'IS', fs: 'FS', rf: 'rise/fall', rl: 'RL', hi: 'HI' }

function equations(rows: LbRow[], method: LbMethod): Eq[] {
  const eqs: Eq[] = []
  const at = (i: number) => rows[i].stn
  if (method === 'rf') {
    for (let i = 1; i < rows.length; i++) {
      const p = cell(startKind(rows[i - 1]), i - 1)
      const e = cell(endKind(rows[i]), i)
      const rf = cell('rf', i)
      const pn = `${NAME[startKind(rows[i - 1])]} at ${at(i - 1)}`
      const en = `${NAME[endKind(rows[i])]} at ${at(i)}`
      // previous reading − this reading = rise/fall
      eqs.push({
        terms: [
          { v: p, c: 1 },
          { v: e, c: -1 },
          { v: rf, c: -1 },
        ],
        say: (v, val) => {
          const P = val(p),
            E = val(e),
            R = val(rf)
          if (v === rf) return `**${at(i)}**: ${pn} − ${en} = ${m3(P)} − ${m3(E)} = ${sg(R)} → **${R >= 0 ? 'rise' : 'fall'} ${m3(Math.abs(R))}**`
          if (v === e) return `**${en}** = previous reading − rise/fall = ${m3(P)} − (${sg(R)}) = **${m3(E)}**`
          return `**${pn}** = next reading + rise/fall = ${m3(E)} + (${sg(R)}) = **${m3(P)}**`
        },
      })
      // RL = previous RL + rise/fall
      const a = cell('rl', i - 1)
      const b = cell('rl', i)
      eqs.push({
        terms: [
          { v: b, c: 1 },
          { v: a, c: -1 },
          { v: rf, c: -1 },
        ],
        say: (v, val) => {
          const A = val(a),
            B = val(b),
            R = val(rf)
          if (v === b) return `**RL of ${at(i)}** = RL of ${at(i - 1)} ${R >= 0 ? '+ rise' : '− fall'} = ${m3(A)} ${R >= 0 ? '+' : '−'} ${m3(Math.abs(R))} = **${m3(B)}**`
          if (v === a) return `**RL of ${at(i - 1)}** = RL of ${at(i)} ${R >= 0 ? '− rise' : '+ fall'} = ${m3(B)} ${R >= 0 ? '−' : '+'} ${m3(Math.abs(R))} = **${m3(A)}**`
          return `**${at(i)}**: RL difference = ${m3(B)} − ${m3(A)} = ${sg(R)} → **${R >= 0 ? 'rise' : 'fall'} ${m3(Math.abs(R))}**`
        },
      })
    }
  } else {
    let setupRow = 0
    rows.forEach((r, i) => {
      if (i > 0) {
        // this point's RL from the HI of the set-up it was read from (a change point's FS: the old one)
        const h = cell('hi', setupRow)
        const e = cell(endKind(r), i)
        const l = cell('rl', i)
        const en = `${NAME[endKind(r)]} at ${at(i)}`
        eqs.push({
          terms: [
            { v: h, c: 1 },
            { v: e, c: -1 },
            { v: l, c: -1 },
          ],
          say: (v, val) => {
            const H = val(h),
              E = val(e),
              L = val(l)
            if (v === l) return `**RL of ${at(i)}** = HI − ${en} = ${m3(H)} − ${m3(E)} = **${m3(L)}**`
            if (v === e) return `**${en}** = HI − RL = ${m3(H)} − ${m3(L)} = **${m3(E)}**`
            return `**HI at ${at(setupRow)}** = RL of ${at(i)} + ${en} = ${m3(L)} + ${m3(E)} = **${m3(H)}**`
          },
        })
      }
      if (r.bs !== undefined) {
        const h = cell('hi', i)
        const l = cell('rl', i)
        const b = cell('bs', i)
        eqs.push({
          terms: [
            { v: h, c: 1 },
            { v: l, c: -1 },
            { v: b, c: -1 },
          ],
          say: (v, val) => {
            const H = val(h),
              L = val(l),
              B = val(b)
            if (v === h) return `**HI at ${at(i)}** = RL + BS = ${m3(L)} + ${m3(B)} = **${m3(H)}**`
            if (v === l) return `**RL of ${at(i)}** = HI − BS = ${m3(H)} − ${m3(B)} = **${m3(L)}**`
            return `**BS at ${at(i)}** = HI − RL = ${m3(H)} − ${m3(L)} = **${m3(B)}**`
          },
        })
        setupRow = i
      }
    })
  }
  return eqs
}

/** propagate from the given cells; returns the blanks in the order found and how, or null if some can't be found */
export function solve(rows: LbRow[], method: LbMethod, blanks: string[]): { order: string[]; steps: string[] } | null {
  const unknown = new Set(blanks)
  const eqs = equations(rows, method)
  const val = (id: string) => cellValue(rows, id)!
  const order: string[] = []
  const steps: string[] = []
  let moved = true
  while (unknown.size && moved) {
    moved = false
    for (const q of eqs) {
      const u = q.terms.filter((t) => unknown.has(t.v))
      if (u.length !== 1) continue
      const v = u[0].v
      unknown.delete(v)
      order.push(v)
      steps.push(q.say(v, val))
      moved = true
    }
  }
  return unknown.size ? null : { order, steps }
}

export function totalsOf(rows: LbRow[]): LbTotals {
  const s = (k: 'bs' | 'fs') => rows.reduce((a, r) => a + (r[k] ?? 0), 0)
  const sumBS = s('bs')
  const sumFS = s('fs')
  const sumRise = rows.reduce((a, r) => a + Math.max(r.rf ?? 0, 0), 0)
  const sumFall = rows.reduce((a, r) => a + Math.max(-(r.rf ?? 0), 0), 0)
  return { sumBS, sumFS, sumRise, sumFall, dBSFS: sumBS - sumFS, dRF: sumRise - sumFall, dRL: rows[rows.length - 1].rl - rows[0].rl }
}

function totalSteps(rows: LbRow[], method: LbMethod, t: LbTotals): string[] {
  const list = (k: 'bs' | 'fs') =>
    rows
      .filter((r) => r[k] !== undefined)
      .map((r) => m3(r[k]!))
      .join(' + ')
  const out = [`**ΣBS** = ${list('bs')} = **${m3(t.sumBS)}**`, `**ΣFS** = ${list('fs')} = **${m3(t.sumFS)}**`]
  if (method === 'rf') {
    const rs = rows.filter((r) => (r.rf ?? 0) > 0).map((r) => m3(r.rf!))
    const fs = rows.filter((r) => (r.rf ?? 0) < 0).map((r) => m3(-r.rf!))
    out.push(`**ΣRise** = ${rs.join(' + ') || '0'} = **${m3(t.sumRise)}**`, `**ΣFall** = ${fs.join(' + ') || '0'} = **${m3(t.sumFall)}**`)
    out.push(`Check: ΣBS − ΣFS = **${sg(t.dBSFS)}**, ΣRise − ΣFall = **${sg(t.dRF)}**, last RL − first RL = ${m3(rows[rows.length - 1].rl)} − ${m3(rows[0].rl)} = **${sg(t.dRL)}** — all three agree ✓`)
  } else {
    out.push(`Check: ΣBS − ΣFS = **${sg(t.dBSFS)}** = last RL − first RL = ${m3(rows[rows.length - 1].rl)} − ${m3(rows[0].rl)} = **${sg(t.dRL)}** ✓ (intermediate sights never enter it)`)
  }
  return out
}

const STN = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

/** a fresh book: `rnd` is a seeded 0–1 generator */
export function makeBook(rnd: () => number, method: LbMethod, level: LbLevel): LbBook {
  const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1))
  /** a staff reading, mm, to the nearest 5 mm */
  const reading = () => int(80, 720) * 5
  for (;;) {
    const n = int(7, 10)
    const nCP = n >= 9 ? 2 : int(1, 2)
    const cps = nCP === 1 ? [int(3, n - 3)] : [int(2, Math.floor(n / 2) - 1), int(Math.floor(n / 2) + 1, n - 2)]
    const bm = [100000, 50000, 150000, 98765, 20450, 112350][int(0, 5)]
    const rows: LbRow[] = []
    let letter = 0
    let cpNo = 0
    for (let i = 0; i < n; i++) {
      if (i === 0) rows.push({ stn: 'BM', remark: 'Bench mark', bs: reading(), rl: bm })
      else if (cps.includes(i)) rows.push({ stn: `CP${++cpNo}`, remark: 'Change point', fs: reading(), bs: reading(), rl: 0 })
      else if (i === n - 1) rows.push({ stn: STN[letter++], remark: 'Last point', fs: reading(), rl: 0 })
      else rows.push({ stn: STN[letter++], remark: '', is: reading(), rl: 0 })
    }
    // reduce: rise & fall, and the HI of every set-up
    let ok = true
    rows.forEach((r, i) => {
      if (i > 0) {
        const p = rows[i - 1][startKind(rows[i - 1])]!
        const e = r[endKind(r)]!
        r.rf = p - e
        if (r.rf === 0) ok = false
        r.rl = rows[i - 1].rl + r.rf
      }
      if (r.bs !== undefined) r.hi = r.rl + r.bs
    })
    if (!ok) continue
    const totals = totalsOf(rows)
    // the cells that may be blank
    const derived: string[] = []
    const reads: string[] = []
    rows.forEach((r, i) => {
      if (i > 0) derived.push(cell('rl', i))
      if (method === 'rf' && i > 0) derived.push(cell('rf', i))
      if (method === 'hi' && r.hi !== undefined) derived.push(cell('hi', i))
      for (const k of ['bs', 'is', 'fs'] as const) if (r[k] !== undefined) reads.push(cell(k, i))
    })
    let blanks: string[] | null = null
    if (level === 'reduce') blanks = derived
    else {
      for (let tries = 0; tries < 600 && !blanks; tries++) {
        const nr = int(3, Math.min(5, reads.length - 2))
        const nd = int(Math.max(3, Math.round(derived.length * 0.35)), Math.round(derived.length * 0.6))
        const pickSome = (a: string[], k: number) => [...a].sort(() => rnd() - 0.5).slice(0, k)
        const cand = [...pickSome(reads, nr), ...pickSome(derived, nd)]
        if (solve(rows, method, cand)) blanks = cand
      }
    }
    if (!blanks) continue
    const sol = solve(rows, method, blanks)!
    return { method, level, rows, totals, blanks: sol.order, steps: [...sol.steps, ...totalSteps(rows, method, totals)] }
  }
}

/** a typed answer for a cell: within half a millimetre */
export const sameMM = (typed: string, mm: number) => {
  const t = typed.trim().replace(/,/g, '').replace(/^\+/, '').replace(/^−/, '-')
  if (!t) return false
  const v = Number(t)
  return isFinite(v) && Math.abs(v * 1000 - mm) < 0.6
}
