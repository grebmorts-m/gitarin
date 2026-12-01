import type { Song } from '../../songs'

/** localStorage keys for the analyzer's remembered state. */
export const ANALYZER_KEYS = {
  tuning: 'gitarin.analyzer.tuning',
  frets: 'gitarin.analyzer.frets',
  finder: 'gitarin.analyzer.finder',
  target: 'gitarin.analyzer.targetSong',
} as const

/**
 * Prepares the analyzer to collect chords for a song: that song becomes the
 * "Add to song" target and the analyzer switches to its tuning. Call right
 * before navigating to the analyzer.
 */
export function prepareAnalyzerFor(song: Song): void {
  try {
    localStorage.setItem(ANALYZER_KEYS.target, JSON.stringify(song.id))
    localStorage.setItem(ANALYZER_KEYS.tuning, JSON.stringify(song.tuning))
  } catch {
    // Storage unavailable: the analyzer opens with its previous state.
  }
}
