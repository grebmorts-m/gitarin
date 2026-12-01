import type { PluckSynth } from 'tone'
import { fretsToMidi } from '../theory/notes'
import type { Frets, Tuning } from '../theory/types'

type ToneModule = typeof import('tone')

interface Rig {
  Tone: ToneModule
  /** One Karplus-Strong voice per string, so strings ring independently like a real guitar. */
  strings: PluckSynth[]
}

let rigPromise: Promise<Rig> | null = null

/**
 * Loads Tone.js on first use (keeps it out of the initial bundle) and starts
 * the audio context. Must be called from a user gesture the first time.
 */
export function getRig(): Promise<Rig> {
  if (!rigPromise) {
    rigPromise = (async () => {
      const Tone = await import('tone')
      await Tone.start()
      const reverb = new Tone.Freeverb({ roomSize: 0.6, dampening: 3000, wet: 0.18 }).toDestination()
      const tone = new Tone.Filter({ frequency: 3800, type: 'lowpass' }).connect(reverb)
      const volume = new Tone.Volume(-4).connect(tone)
      const strings = Array.from({ length: 6 }, () =>
        new Tone.PluckSynth({ attackNoise: 1.2, dampening: 3600, resonance: 0.97, release: 0.6 }).connect(volume),
      )
      return { Tone, strings }
    })()
    rigPromise.catch(() => {
      rigPromise = null
    })
  }
  return rigPromise
}

export interface StrumOptions {
  /** Tone.js time to start at; defaults to now. */
  time?: number
  /** Seconds before the strings are damped; defaults to letting them ring. */
  duration?: number
  /** Down strums go low → high. */
  direction?: 'down' | 'up'
  /** Seconds between neighbouring strings. */
  spread?: number
}

/** Strums the sounded strings of a shape. */
export async function strum(frets: Frets, tuning: Tuning, options: StrumOptions = {}): Promise<void> {
  const { Tone, strings } = await getRig()
  const { direction = 'down', spread = 0.028 } = options
  const start = options.time ?? Tone.now() + 0.02
  const midi = fretsToMidi(frets, tuning)
  const order = midi.map((_, i) => i)
  if (direction === 'up') order.reverse()

  let step = 0
  for (const i of order) {
    const m = midi[i]
    const synth = strings[i]
    if (!synth) continue
    if (m == null) {
      // A muted string stops ringing from the previous chord.
      synth.triggerRelease(start)
      continue
    }
    const t = start + step * spread
    synth.triggerAttack(Tone.Frequency(m, 'midi').toFrequency(), t)
    if (options.duration != null) synth.triggerRelease(start + options.duration)
    step++
  }
}

/** Damps every string immediately. */
export async function silence(): Promise<void> {
  if (!rigPromise) return
  const { Tone, strings } = await rigPromise
  const now = Tone.now()
  for (const s of strings) s.triggerRelease(now)
}
