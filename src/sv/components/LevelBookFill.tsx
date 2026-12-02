// Level book with blanks: the whole page — readings, rise/fall (or HI), RL and the arithmetic check —
// with some cells left out. Type into the blank cells, check, and see how each one is found.
import { useMemo, useState } from 'react'
import { Md } from '../../components/ui'
import { useStore } from '../../store'
import { rng } from '../drills/gens'
import { cellValue, m3, makeBook, sameMM, sg, totalsFor, type LbLevel, type LbMethod, type LbRow, type TotalKey } from '../drills/levelBook'

const TOTAL_LABEL: Record<TotalKey, string> = {
  sumBS: 'ΣBS',
  sumFS: 'ΣFS',
  sumRise: 'ΣRise',
  sumFall: 'ΣFall',
  dBSFS: 'ΣBS − ΣFS',
  dRF: 'ΣRise − ΣFall',
  dRL: 'Last RL − First RL',
}

type St = 'idle' | 'right' | 'wrong' | 'shown'

export function LevelBookFill() {
  const record = useStore((s) => s.record)
  const [method, setMethod] = useState<LbMethod>('rf')
  const [level, setLevel] = useState<LbLevel>('missing')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const book = useMemo(() => makeBook(rng(seed), method, level), [seed, method, level])
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState(false)
  const [reveal, setReveal] = useState(false)
  const blank = useMemo(() => new Set(book.blanks), [book])
  const tkeys = totalsFor(method)

  const fresh = (m = method, l = level) => {
    setMethod(m)
    setLevel(l)
    setSeed(Math.floor(Math.random() * 1e9))
    setTyped({})
    setChecked(false)
    setReveal(false)
  }

  // ── marking
  const rfRight = (i: number) => {
    const v = book.rows[i].rf!
    const rise = (typed[`rise:${i}`] ?? '').trim()
    const fall = (typed[`fall:${i}`] ?? '').trim()
    const zero = (s: string) => !s || sameMM(s, 0)
    return v > 0 ? sameMM(rise, v) && zero(fall) : sameMM(fall.replace(/^[-−]/, ''), -v) && zero(rise)
  }
  const cellRight = (id: string) => (id.startsWith('rf:') ? rfRight(+id.slice(3)) : sameMM(typed[id] ?? '', cellValue(book.rows, id)!))
  const totRight = (k: TotalKey) => sameMM(typed['t:' + k] ?? '', book.totals[k])
  const all = [...book.blanks.map((id) => cellRight(id)), ...tkeys.map((k) => totRight(k))]
  const score = all.filter(Boolean).length
  const st = (right: boolean): St => (reveal && !right ? 'shown' : checked ? (right ? 'right' : 'wrong') : 'idle')

  const check = () => {
    setChecked(true)
    const ok = score === all.length
    record(`sv-level:drill:lbook-${method}-${level}`, ok, 'sv-level')
    if (ok) setReveal(true)
  }

  const set = (k: string, v: string) => setTyped((x) => ({ ...x, [k]: v }))

  /** a blank box, or the answer once revealed */
  const box = (k: string, ans: string, s: St) =>
    s === 'shown' ? (
      <span className="block px-1.5 py-1 num text-accent font-semibold" title="answer">
        {ans}
      </span>
    ) : (
      <input
        className={'lb-in ' + (s === 'right' ? 'is-right' : s === 'wrong' ? 'is-wrong' : '')}
        value={typed[k] ?? ''}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        placeholder="?"
        aria-label={k}
        onChange={(e) => set(k, e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && check()}
      />
    )

  const Given = ({ v }: { v?: number }) => <span className="block px-1.5 num text-right">{v === undefined ? '' : m3(v)}</span>

  const readingCell = (r: LbRow, i: number, k: 'bs' | 'is' | 'fs') => {
    const id = `${k}:${i}`
    if (r[k] === undefined) return <td />
    return <td>{blank.has(id) ? box(id, m3(r[k]!), st(cellRight(id))) : <Given v={r[k]} />}</td>
  }

  const rfCells = (r: LbRow, i: number) => {
    if (i === 0) return [<td key="r" />, <td key="f" />]
    const v = r.rf!
    if (!blank.has(`rf:${i}`))
      return [
        <td key="r">
          <Given v={v > 0 ? v : undefined} />
        </td>,
        <td key="f">
          <Given v={v < 0 ? -v : undefined} />
        </td>,
      ]
    const s = st(rfRight(i))
    if (s === 'shown')
      return [
        <td key="r">{v > 0 ? box(`rise:${i}`, m3(v), s) : null}</td>,
        <td key="f">{v < 0 ? box(`fall:${i}`, m3(-v), s) : null}</td>,
      ]
    return [
      <td key="r">
        {box(`rise:${i}`, '', s)}
      </td>,
      <td key="f">
        {box(`fall:${i}`, '', s)}
      </td>,
    ]
  }

  const plainCell = (r: LbRow, i: number, k: 'rl' | 'hi') => {
    const id = `${k}:${i}`
    if (r[k] === undefined) return <td />
    return <td>{blank.has(id) ? box(id, m3(r[k]!), st(cellRight(id))) : <Given v={r[k]} />}</td>
  }

  const blanksLeft = book.blanks.length + tkeys.length
  const filled = Object.values(typed).filter((v) => v.trim()).length

  return (
    <div className="card p-5 space-y-4">
      <div>
        <h2 className="text-lg font-extrabold">Level book — fill in the blanks</h2>
        <p className="text-sm text-mute mt-1 max-w-3xl">
          A whole page of a level book with entries missing. Work out every blank cell from the ones given, then total the columns and apply the arithmetic check. Readings are in metres; RL of the BM is given.
          {method === 'rf' && ' For a missing rise/fall, put the value in the right column and leave the other empty.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-faint mr-1">Method</span>
        {(
          [
            ['rf', 'Rise & fall'],
            ['hi', 'Height of instrument'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={'chip !text-xs cursor-pointer ' + (method === v ? '!border-accent text-accent' : 'hover:text-ink')} onClick={() => fresh(v, level)}>
            {l}
          </button>
        ))}
        <span className="text-faint ml-3 mr-1">Blanks</span>
        {(
          [
            ['missing', 'Missing entries (readings too)'],
            ['reduce', 'Reduce the whole book'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={'chip !text-xs cursor-pointer ' + (level === v ? '!border-accent text-accent' : 'hover:text-ink')} onClick={() => fresh(method, v)}>
            {l}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto -mx-1 px-1">
        <table className="sv-grid lb-table border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th>Station</th>
              <th className="r">BS</th>
              <th className="r">IS</th>
              <th className="r">FS</th>
              {method === 'rf' ? (
                <>
                  <th className="r">Rise</th>
                  <th className="r">Fall</th>
                </>
              ) : (
                <th className="r">HI</th>
              )}
              <th className="r">RL</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {book.rows.map((r, i) => (
              <tr key={i}>
                <td className="font-semibold px-1.5 whitespace-nowrap">{r.stn}</td>
                {readingCell(r, i, 'bs')}
                {readingCell(r, i, 'is')}
                {readingCell(r, i, 'fs')}
                {method === 'rf' ? rfCells(r, i) : plainCell(r, i, 'hi')}
                {plainCell(r, i, 'rl')}
                <td className="text-xs text-mute px-1.5 whitespace-nowrap">{i === 0 ? `Bench mark, RL ${m3(r.rl)}` : r.remark}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="lb-sum">
              <td className="font-bold px-1.5">Σ</td>
              <td>
                {box('t:sumBS', m3(book.totals.sumBS), st(totRight('sumBS')))}
              </td>
              <td />
              <td>
                {box('t:sumFS', m3(book.totals.sumFS), st(totRight('sumFS')))}
              </td>
              {method === 'rf' ? (
                <>
                  <td>
                    {box('t:sumRise', m3(book.totals.sumRise), st(totRight('sumRise')))}
                  </td>
                  <td>
                    {box('t:sumFall', m3(book.totals.sumFall), st(totRight('sumFall')))}
                  </td>
                </>
              ) : (
                <td />
              )}
              <td />
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div>
        <div className="text-xs font-bold text-mute uppercase tracking-wider mb-1.5">Arithmetic check</div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          {tkeys
            .filter((k) => k.startsWith('d'))
            .map((k, j, a) => (
              <label key={k} className="flex flex-col gap-0.5 text-xs">
                <span className="text-mute font-semibold">
                  {TOTAL_LABEL[k]} {j < a.length - 1 ? <span className="text-faint">=</span> : null}
                </span>
                {box('t:' + k, sg(book.totals[k]), st(totRight(k)))}
              </label>
            ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={check}>
          Check
        </button>
        <button className="btn" onClick={() => setReveal(true)}>
          Show answers & working
        </button>
        <button className="btn btn-ghost" onClick={() => fresh()}>
          ↻ New book
        </button>
        <span className="text-xs text-faint num ml-1">
          {checked ? (
            <span className={score === all.length ? 'text-good font-bold' : 'text-mute'}>
              {score} / {all.length} right{score === all.length ? ' — book closes ✓' : ''}
            </span>
          ) : (
            `${blanksLeft} blanks · ${Math.min(filled, blanksLeft)} filled`
          )}
        </span>
      </div>

      {reveal && (
        <div className="rounded-xl bg-panel2 p-3 text-sm">
          <div className="font-bold mb-1.5">How each blank is found</div>
          <ol className="space-y-1 list-decimal pl-5">
            {book.steps.map((s, i) => (
              <li key={i}>
                <Md>{s}</Md>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
