import type { PlayablePart } from '../songs'
import { totalSteps } from '../songs'
import { clickAt, getRig, releaseAt, strumAt } from './guitar'
import type { Rig } from './guitar'
import { buildSchedule, eventCovering, PPQ, TICKS_PER_STEP } from './schedule'

export type PlayState = 'stopped' | 'playing' | 'paused'

export interface PlayOptions {
  loop: boolean
  metronome: boolean
}

/**
 * Plays one song at a time on Tone.js's Transport. The song and options can
 * be swapped while playing (edits, tempo, loop, metronome): the schedule is
 * rebuilt and playback carries on from the same position.
 */
class Player {
  private rig: Rig | null = null
  private song: PlayablePart | null = null
  private options: PlayOptions = { loop: false, metronome: false }
  private state: PlayState = 'stopped'
  private listeners = new Set<() => void>()

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = (): PlayState => this.state

  /** Bound, so it can be passed around as a stable callback. */
  getPosition = (): number | null => this.position()

  private setState(state: PlayState) {
    if (state === this.state) return
    this.state = state
    for (const l of this.listeners) l()
  }

  /**
   * Starts or resumes, optionally from a given step. Must be called from a
   * user gesture the first time (browsers require it for audio).
   */
  async play(song: PlayablePart, options: PlayOptions, fromStep?: number): Promise<void> {
    this.rig = await getRig()
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    if (transport.state === 'stopped' && transport.PPQ !== PPQ) transport.PPQ = PPQ
    if (this.song && this.song.id !== song.id) this.stop()
    this.update(song, options)
    if (fromStep != null) transport.ticks = Math.max(0, Math.min(totalSteps(song.bars) - 1, Math.floor(fromStep))) * TICKS_PER_STEP

    // Resuming in the middle of a chord: strum it so there's no silence until the next one.
    const step = transport.ticks / TICKS_PER_STEP
    const covering = eventCovering(song, step)
    const shape = covering && song.palette.find((c) => c.id === covering.chordId)
    if (covering && shape) strumAt(this.rig, shape.frets, song.tuning, Tone.now(), { ring: this.stepsToSeconds(covering.start + covering.length - step) })

    transport.start()
    this.setState('playing')
  }

  pause(): void {
    if (!this.rig || this.state !== 'playing') return
    const { Tone } = this.rig
    Tone.getTransport().pause()
    releaseAt(this.rig, Tone.now())
    this.setState('paused')
  }

  /** Stops and rewinds to the start. */
  stop(): void {
    if (!this.rig) return
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    transport.stop()
    transport.ticks = 0
    releaseAt(this.rig, Tone.now())
    this.setState('stopped')
  }

  /** Jumps to a step. While playing, the chord sounding there is strummed. */
  seek(step: number): void {
    if (!this.rig || !this.song) return
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    const max = totalSteps(this.song.bars) - 1
    const clamped = Math.max(0, Math.min(max, Math.floor(step)))
    transport.ticks = clamped * TICKS_PER_STEP
    if (this.state === 'stopped') this.setState('paused')
    releaseAt(this.rig, Tone.now())
    if (this.state === 'playing') {
      const ev = this.song.events.find((e) => clamped >= e.start && clamped < e.start + e.length)
      const shape = ev && this.song.palette.find((c) => c.id === ev.chordId)
      if (ev && shape) strumAt(this.rig, shape.frets, this.song.tuning, Tone.now(), { ring: this.stepsToSeconds(ev.start + ev.length - clamped) })
    }
  }

  /** Replaces the song and options; reschedules if audio is loaded. Cheap to call on every edit. */
  update(song: PlayablePart, options: PlayOptions): void {
    // A different part (or song) replaces what's playing: start over rather than jump into it.
    if (this.song && this.song.id !== song.id && this.state !== 'stopped') this.stop()
    this.song = song
    this.options = options
    if (!this.rig) return
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    transport.bpm.value = song.bpm
    this.reschedule()
    // The song may have become shorter than the current position.
    const end = totalSteps(song.bars) * TICKS_PER_STEP
    if (transport.ticks >= end) {
      if (options.loop) transport.ticks = 0
      else if (this.state === 'playing') this.stop()
    }
  }

  /** Song steps (sixteenths) to seconds at the current tempo. */
  private stepsToSeconds(steps: number): number {
    return this.song ? (steps / 4) * (60 / this.song.bpm) : 0
  }

  private reschedule(): void {
    if (!this.rig || !this.song) return
    const rig = this.rig
    const { Tone } = rig
    const transport = Tone.getTransport()
    const song = this.song
    const { items, endTick } = buildSchedule(song, { metronome: this.options.metronome })

    transport.cancel(0)
    for (const item of items) {
      transport.schedule((time) => {
        if (item.kind === 'strum') strumAt(rig, item.frets, song.tuning, time, { ring: this.stepsToSeconds(item.length / TICKS_PER_STEP) })
        else if (item.kind === 'release') releaseAt(rig, time)
        else clickAt(rig, time, item.accent)
      }, `${item.tick}i`)
    }

    transport.loop = this.options.loop
    transport.loopStart = 0
    transport.loopEnd = `${endTick}i`
    if (this.options.loop) {
      // The loop end is exclusive, so a chord damped exactly at the end would ring into the next pass.
      if (items.some((i) => i.kind === 'release' && i.tick === endTick)) transport.schedule((time) => releaseAt(rig, time), 0)
    } else {
      transport.schedule((time) => {
        Tone.getDraw().schedule(() => this.stop(), time)
      }, `${endTick}i`)
    }
  }

  /** Current position in steps as heard (not the look-ahead scheduling time), or null when stopped. */
  position(): number | null {
    if (!this.rig || this.state === 'stopped') return null
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    const ticks = this.state === 'playing' ? transport.getTicksAtTime(Tone.immediate()) : transport.ticks
    return Math.max(0, ticks / TICKS_PER_STEP)
  }
}

export const player = new Player()
