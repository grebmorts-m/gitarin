import type { PluckSynth, Synth, Volume } from 'tone'
import { fretsToMidi } from '../theory/notes'
import type { Frets, Tuning } from '../theory/types'
import { playThroughSilentSwitch } from './unmuteIos'

type ToneModule = typeof import('tone')

export interface Rig {
  Tone: ToneModule
  /** One Karplus-Strong voice per string, so strings ring independently like a real guitar. */
  strings: PluckSynth[]
  /** A second guitar for the melody, so lead notes never cut the chord's strings short. */
  lead: PluckSynth[]
  /** Each guitar's level stage, for the song's mix. */
  chordVolume: Volume
  leadVolume: Volume
  /** Short blip for the metronome. */
  click: Synth
}

/**
 * How the guitar sounds. Lower `attackNoise` = less pick click; lower
 * `dampening` and `brightness` = darker, softer tone; larger `spread` = a
 * slower, gentler strum. The `body*` settings shape the tone like a wooden
 * guitar body; without them the plucked strings sound thin, like a harpsichord.
 */
export interface GuitarSound {
  /** Amount of noise burst that excites each string (the "pick"). Tone.js range 0.1–20. */
  attackNoise: number
  /** Cutoff (Hz) of the string's own damping filter: lower = warmer string. */
  dampening: number
  /** How long strings ring (0–1). */
  resonance: number
  /** Cutoff (Hz) of the low-pass on the whole guitar. */
  brightness: number
  /** Boost (dB) of the body's air resonance around 100 Hz: more = fuller, boomier. */
  bodyLow: number
  /** Boost (dB) of the top plate resonance around 200 Hz: more = warmer. */
  bodyMid: number
  /** Cut (dB, negative) around 2.5 kHz, where the harpsichord-like jangle sits. */
  jangle: number
  /** How far the strings are spread across the stereo field (0–1). */
  width: number
  /** Random variation (dB) of each string's loudness in a strum, so it sounds played by hand. */
  humanize: number
  /** Output level in dB. */
  volume: number
  /** Reverb mix (0–1). */
  reverb: number
  /** Seconds between neighbouring strings in a strum. */
  spread: number
  /**
   * When a chord's length is known (playing a song), each string's decay is
   * stretched to this many times the chord's length, so it is still clearly
   * heard when the chord ends (about −20 dB at 3). Lower = more natural fade.
   */
  sustain: number
  /** Shortest decay (seconds) used when stretching, so short chords don't ring thin. */
  minRing: number
}

export const SOUND: GuitarSound = {
  attackNoise: 0.8,
  dampening: 1600,
  resonance: 0.97,
  brightness: 3200,
  bodyLow: 5,
  bodyMid: 3,
  jangle: -4,
  width: 0.35,
  humanize: 2.5,
  volume: -8,
  reverb: 0.18,
  spread: 0.036,
  sustain: 3,
  minRing: 2,
}

/** The melody guitar: picked a little harder and brighter, nearer the middle, so it sits on top of the chords. */
export const LEAD_SOUND: GuitarSound = {
  ...SOUND,
  attackNoise: 1.2,
  dampening: 2600,
  brightness: 4200,
  width: 0.12,
  humanize: 1,
  volume: -5,
}

/** Highest string feedback; closer to 1 risks a string that never dies away. */
const MAX_RESONANCE = 0.998

/**
 * String feedback (`PluckSynth.resonance`) that makes a string of `freq` Hz
 * decay over roughly `ringSeconds × SOUND.sustain`. A plucked string loses a
 * fixed share per trip round its delay loop, so high strings need more
 * feedback than low ones to ring as long.
 */
export function resonanceFor(freq: number, ringSeconds: number, sound: GuitarSound = SOUND): number {
  const decay = Math.max(sound.minRing, ringSeconds * sound.sustain)
  // Feedback per pass for a −60 dB (1/1000) decay in `decay` seconds.
  const g = Math.pow(1000, -1 / (freq * decay))
  return Math.min(MAX_RESONANCE, Math.max(sound.resonance, g))
}

/** Builds six string voices (and their effects) into Tone's current context, with the level stage they share. */
export function buildStrings(Tone: ToneModule, sound: GuitarSound = SOUND): { strings: PluckSynth[]; volume: Volume } {
  const reverb = new Tone.Freeverb({ roomSize: 0.45, dampening: 2500, wet: sound.reverb }).toDestination()
  const tone = new Tone.Filter({ frequency: sound.brightness, type: 'lowpass', rolloff: -12 }).connect(reverb)
  const jangle = new Tone.Filter({ frequency: 2500, type: 'peaking', Q: 0.9, gain: sound.jangle }).connect(tone)
  const bodyMid = new Tone.Filter({ frequency: 200, type: 'peaking', Q: 1.2, gain: sound.bodyMid }).connect(jangle)
  const bodyLow = new Tone.Filter({ frequency: 100, type: 'peaking', Q: 1.4, gain: sound.bodyLow }).connect(bodyMid)
  const volume = new Tone.Volume(sound.volume).connect(bodyLow)
  const strings = Array.from({ length: 6 }, (_, i) => {
    // Low strings slightly left, high strings slightly right, as if sitting in front of the player.
    const panner = new Tone.Panner(((i / 5) * 2 - 1) * sound.width).connect(volume)
    return new Tone.PluckSynth({ attackNoise: sound.attackNoise, dampening: sound.dampening, resonance: sound.resonance, release: 0.6 }).connect(panner)
  })
  return { strings, volume }
}

/**
 * A song-mix level (0–100 %) as the guitar's output in dB: 100 % is the sound's own level, lower
 * levels follow a loudness curve so the slider feels even, and 0 % is silent.
 */
export function levelToDb(base: number, level: number): number {
  if (level <= 0) return -Infinity
  return base + 40 * Math.log10(Math.min(100, level) / 100)
}

/** Applies the song's mix to both guitars. */
export function setMix(rig: Rig, mix: { chords: number; melody: number }): void {
  rig.chordVolume.volume.value = levelToDb(SOUND.volume, mix.chords)
  rig.leadVolume.volume.value = levelToDb(LEAD_SOUND.volume, mix.melody)
}

let rigPromise: Promise<Rig> | null = null

/**
 * Loads Tone.js on first use (keeps it out of the initial bundle) and starts
 * the audio context. Must be called from a user gesture the first time.
 */
export function getRig(): Promise<Rig> {
  // Before any await, so it still counts as part of the tap.
  playThroughSilentSwitch()
  if (!rigPromise) {
    rigPromise = (async () => {
      const Tone = await import('tone')
      await Tone.start()
      const chords = buildStrings(Tone)
      const melody = buildStrings(Tone, LEAD_SOUND)
      const click = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.02 },
        volume: -10,
      }).toDestination()
      return { Tone, strings: chords.strings, lead: melody.strings, chordVolume: chords.volume, leadVolume: melody.volume, click }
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
  /** How long the chord should ring (seconds); strings then sustain to match. Natural decay when omitted. */
  ring?: number
}

/**
 * Strums a shape at an exact audio time with an already loaded rig. Muted
 * strings are damped, so the previous chord doesn't ring through them.
 */
export function strumAt(rig: Rig, frets: Frets, tuning: Tuning, time: number, options: Omit<StrumOptions, 'time'> = {}): void {
  const { Tone, strings } = rig
  const { direction = 'down', spread = SOUND.spread } = options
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
    const at = time + step * spread
    const freq = Tone.Frequency(m, 'midi').toFrequency()
    // Read by triggerAttack and scheduled at `at`, so setting it here is exact.
    synth.resonance = options.ring != null ? resonanceFor(freq, options.ring) : SOUND.resonance
    synth.volume.setValueAtTime(-Math.random() * SOUND.humanize, at)
    synth.triggerAttack(freq, at)
    if (options.duration != null) synth.triggerRelease(time + options.duration)
    step++
  }
}

/** Damps every chord string at an exact audio time (the melody guitar keeps ringing). */
export function releaseAt(rig: Rig, time: number): void {
  for (const s of rig.strings) s.triggerRelease(time)
}

/** Plucks one melody note (a fret on a string) on the lead guitar at an exact audio time. */
export function pluckAt(rig: Rig, string: number, fret: number, tuning: Tuning, time: number, ring?: number): void {
  const synth = rig.lead[string]
  const frets: Frets = [null, null, null, null, null, null]
  frets[string] = fret
  const m = fretsToMidi(frets, tuning)[string]
  if (!synth || m == null) return
  const freq = rig.Tone.Frequency(m, 'midi').toFrequency()
  synth.resonance = ring != null ? resonanceFor(freq, ring, LEAD_SOUND) : LEAD_SOUND.resonance
  synth.volume.setValueAtTime(-Math.random() * LEAD_SOUND.humanize, time)
  synth.triggerAttack(freq, time)
}

/** Damps melody strings at an exact audio time: one string, or all of them. */
export function releaseLeadAt(rig: Rig, time: number, string?: number): void {
  for (const [i, s] of rig.lead.entries()) if (string == null || i === string) s.triggerRelease(time)
}

/** Damps both guitars. */
export function releaseAllAt(rig: Rig, time: number): void {
  releaseAt(rig, time)
  releaseLeadAt(rig, time)
}

/** Plucks one melody note now, to hear it while writing (loads audio on first use). */
export async function pluck(string: number, fret: number, tuning: Tuning): Promise<void> {
  const rig = await getRig()
  pluckAt(rig, string, fret, tuning, rig.Tone.now() + 0.02)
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
  releaseAllAt(rig, rig.Tone.now())
}
