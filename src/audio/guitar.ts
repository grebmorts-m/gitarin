import type { PluckSynth, Synth } from 'tone'
import { fretsToMidi } from '../theory/notes'
import type { Frets, Tuning } from '../theory/types'

type ToneModule = typeof import('tone')

export interface Rig {
  Tone: ToneModule
  /** One Karplus-Strong voice per string, so strings ring independently like a real guitar. */
  strings: PluckSynth[]
  /** Short blip for the metronome. */
  click: Synth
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
      const click = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.02 },
        volume: -10,
      }).toDestination()
      return { Tone, strings, click }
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

/**
 * Strums a shape at an exact audio time with an already loaded rig. Muted
 * strings are damped, so the previous chord doesn't ring through them.
 */
export function strumAt(rig: Rig, frets: Frets, tuning: Tuning, time: number, options: Omit<StrumOptions, 'time'> = {}): void {
  const { Tone, strings } = rig
  const { direction = 'down', spread = 0.028 } = options
  const midi = fretsToMidi(frets, tuning)
  const order = midi.map((_, i) => i)
  if (direction === 'up') order.reverse()

  let step = 0
  for (const i of order) {
    const m = midi[i]
    const synth = strings[i]
    if (!synth) continue
    if (m == null) {
      synth.triggerRelease(time)
      continue
    }
    synth.triggerAttack(Tone.Frequency(m, 'midi').toFrequency(), time + step * spread)
    if (options.duration != null) synth.triggerRelease(time + options.duration)
    step++
  }
}

/** Damps every string at an exact audio time. */
export function releaseAt(rig: Rig, time: number): void {
  for (const s of rig.strings) s.triggerRelease(time)
}

/** A metronome click; beat 1 of each bar is higher. */
export function clickAt(rig: Rig, time: number, accent: boolean): void {
  rig.click.triggerAttackRelease(accent ? 'C6' : 'G5', 0.03, time)
}

/** Strums the sounded strings of a shape now (loads audio on first use). */
export async function strum(frets: Frets, tuning: Tuning, options: StrumOptions = {}): Promise<void> {
  const rig = await getRig()
  strumAt(rig, frets, tuning, options.time ?? rig.Tone.now() + 0.02, options)
}

/** Damps every string immediately. */
export async function silence(): Promise<void> {
  if (!rigPromise) return
  const rig = await rigPromise
  releaseAt(rig, rig.Tone.now())
}
