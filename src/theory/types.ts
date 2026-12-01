/**
 * A tuning lists the open-string notes with octaves, from the lowest
 * (thickest) string to the highest: standard is ["E2","A2","D3","G3","B3","E4"].
 */
export type Tuning = string[]

/** A fret per string in the same order as the tuning. `null` = muted, 0 = open. */
export type Frets = (number | null)[]

/** A named chord shape, e.g. what the analyzer adds to a song's palette. */
export interface ChordShape {
  id: string
  name: string
  frets: Frets
}
