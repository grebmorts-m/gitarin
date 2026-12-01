import { ROOTS } from '../../theory'
import type { ChordMatch } from '../../theory'

/** What the "Find a chord" pickers hold. */
export interface FinderChord {
  root: string
  suffix: string
  /** Slash bass, or '' for none. */
  bass: string
}

export const DEFAULT_FINDER: FinderChord = { root: 'C', suffix: '', bass: '' }

export function finderSymbol({ root, suffix, bass }: FinderChord): string {
  return root + suffix + (bass && bass !== root ? `/${bass}` : '')
}

export function isFinderChord(v: unknown): v is FinderChord {
  const c = v as FinderChord
  return (
    !!c &&
    typeof c === 'object' &&
    ROOTS.includes(c.root) &&
    typeof c.suffix === 'string' &&
    (c.bass === '' || ROOTS.includes(c.bass))
  )
}

/** "Am7/G" → { root: A, suffix: m7, bass: G }. A trailing "/9" (as in 6/9) is not a bass. */
export function toFinderChord(match: Pick<ChordMatch, 'symbol' | 'root'>): FinderChord | null {
  if (!ROOTS.includes(match.root)) return null
  const slash = /^(.*)\/([A-G][#b]?)$/.exec(match.symbol)
  const body = slash ? slash[1] : match.symbol
  const bass = slash ? slash[2] : ''
  if (bass && !ROOTS.includes(bass)) return null
  return { root: match.root, suffix: body.slice(match.root.length), bass }
}
