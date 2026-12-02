import { describe, expect, it } from 'vitest'
import { reduceLevels } from '../engine/level'
import { rng } from './gens'
import { cellValue, makeBook, sameMM, solve, type LbLevel, type LbMethod } from './levelBook'

const kinds: [LbMethod, LbLevel][] = [
  ['rf', 'missing'],
  ['rf', 'reduce'],
  ['hi', 'missing'],
  ['hi', 'reduce'],
]

describe('level book fill-in-the-blanks', () => {
  it.each(kinds)('%s / %s books agree with the level engine and every blank can be found', (method, level) => {
    for (let seed = 1; seed <= 150; seed++) {
      const b = makeBook(rng(seed), method, level)
      // same RLs as the field-book engine
      const res = reduceLevels(
        b.rows.map((r) => ({ bs: r.bs != null ? r.bs / 1000 : null, is: r.is != null ? r.is / 1000 : null, fs: r.fs != null ? r.fs / 1000 : null })),
        b.rows[0].rl / 1000,
      )
      expect(res.ok).toBe(true)
      res.rows.forEach((x, i) => expect(x.rl! * 1000).toBeCloseTo(b.rows[i].rl, 6))
      expect(b.totals.dBSFS).toBe(b.totals.dRL)
      expect(b.totals.dRF).toBe(b.totals.dRL)
      // the blanks are real cells, found in order, one step each
      expect(b.blanks.length).toBeGreaterThan(2)
      b.blanks.forEach((id) => expect(cellValue(b.rows, id)).toBeTypeOf('number'))
      expect(solve(b.rows, method, b.blanks)).not.toBeNull()
      if (level === 'missing') expect(b.blanks.some((id) => /^(bs|is|fs):/.test(id))).toBe(true)
      if (level === 'reduce') expect(b.blanks.every((id) => /^(rf|rl|hi):/.test(id))).toBe(true)
    }
  })
  it('refuses a blank set that cannot be worked out', () => {
    const b = makeBook(rng(7), 'rf', 'reduce')
    // a reading and both things that would give it, gone together with the next RL
    expect(solve(b.rows, 'rf', ['is:1', 'rf:1', 'rl:1', 'rf:2', 'rl:2'])).toBeNull()
  })
  it('reads typed answers to the millimetre', () => {
    expect(sameMM('1.235', 1235)).toBe(true)
    expect(sameMM('+0.42', 420)).toBe(true)
    expect(sameMM('−0.300', -300)).toBe(true)
    expect(sameMM('1.236', 1235)).toBe(false)
    expect(sameMM('', 0)).toBe(false)
  })
})
