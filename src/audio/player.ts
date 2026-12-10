import type { PlayablePart } from '../songs'
import { totalSteps } from '../songs'
import { clickAt, getRig, pluckAt, releaseAllAt, releaseAt, releaseLeadAt, setMix, strumAt } from './guitar'
import type { Rig } from './guitar'
import { buildSchedule, eventCovering, PPQ, TICKS_PER_STEP } from './schedule'

export type PlayState = 'stopped' | 'playing' | 'paused'

export interface PlayOptions {
  loop: boolean
  metronome: boolean
  /** One bar of clicks before playing starts, to get the first chord under the fingers. */
  countIn?: boolean
}

const COUNT_IN_BEATS = 4
/** Timers fire this far ahead of the audio time they schedule, so late timers still land on the beat. */
const TIMER_LEAD = 0.15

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
  /** Audio time the count-in ends and the part starts; null when not counting in. */
  private countInEnd: number | null = null
  private timers: ReturnType<typeof setTimeout>[] = []

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = (): PlayState => this.state

  /** Bound, so it can be passed around as a stable callback. */
  getPosition = (): number | null => this.position()

  /** Beats left in the count-in (4 → 1), or null when not counting in. */
  getCountIn = (): number | null => {
    if (this.countInEnd == null || !this.rig || !this.song) return null
    const left = (this.countInEnd - this.rig.Tone.immediate()) / (60 / this.song.bpm)
    return Math.max(1, Math.min(COUNT_IN_BEATS, Math.ceil(left)))
  }

  /** Runs `fn` with an exact audio time, from a timer set to fire a little before it. */
  private at(time: number, fn: (time: number) => void) {
    const Tone = this.rig!.Tone
    this.timers.push(setTimeout(() => fn(time), Math.max(0, (time - Tone.now() - TIMER_LEAD) * 1000)))
  }

  private cancelCountIn() {
    for (const t of this.timers) clearTimeout(t)
    this.timers = []
    this.countInEnd = null
  }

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

    const rig = this.rig
    const begin = (time: number) => {
      // Resuming in the middle of a chord: strum it so there's no silence until the next one.
      const step = transport.ticks / TICKS_PER_STEP
      const covering = eventCovering(song, step)
      const shape = covering && song.palette.find((c) => c.id === covering.chordId)
      if (covering && shape) strumAt(rig, shape.frets, song.tuning, time, { ring: this.stepsToSeconds(covering.start + covering.length - step) })
      this.pluckCovering(step, time)
      transport.start(time, `${transport.ticks}i`)
    }

    this.cancelCountIn()
    if (options.countIn) {
      const beat = 60 / song.bpm
      const first = Tone.now() + 0.05
      for (let i = 0; i < COUNT_IN_BEATS; i++) this.at(first + i * beat, (time) => clickAt(rig, time, i === 0))
      const end = first + COUNT_IN_BEATS * beat
      this.countInEnd = end
      this.at(end, (time) => {
        this.timers = []
        this.countInEnd = null
        begin(time)
      })
    } else begin(Tone.now())
    this.setState('playing')
  }

  pause(): void {
    if (!this.rig || this.state !== 'playing') return
    const { Tone } = this.rig
    if (this.countInEnd != null) {
      // Nothing has played yet: back to where it was.
      this.cancelCountIn()
      this.setState(Tone.getTransport().ticks > 0 ? 'paused' : 'stopped')
      return
    }
    Tone.getTransport().pause()
    releaseAllAt(this.rig, Tone.now())
    this.setState('paused')
  }

  /** Stops and rewinds to the start. */
  stop(): void {
    if (!this.rig) return
    this.cancelCountIn()
    const { Tone } = this.rig
    const transport = Tone.getTransport()
    transport.stop()
    transport.ticks = 0
    releaseAllAt(this.rig, Tone.now())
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
    releaseAllAt(this.rig, Tone.now())
    if (this.state === 'playing' && this.countInEnd == null) {
      const ev = this.song.events.find((e) => clamped >= e.start && clamped < e.start + e.length)
      const shape = ev && this.song.palette.find((c) => c.id === ev.chordId)
      if (ev && shape) strumAt(this.rig, shape.frets, this.song.tuning, Tone.now(), { ring: this.stepsToSeconds(ev.start + ev.length - clamped) })
      this.pluckCovering(clamped, Tone.now(), true)
    }
  }

  /** Resuming or seeking into held melody notes: pluck them so they aren't silent until the next one. */
  private pluckCovering(step: number, time: number, includeStarts = false): void {
    if (!this.rig || !this.song) return
    for (const n of this.song.notes) {
      const inside = includeStarts ? step >= n.start : step > n.start
      if (inside && step < n.start + n.length) pluckAt(this.rig, n.string, n.fret, this.song.tuning, time, this.stepsToSeconds(n.start + n.length - step))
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
    setMix(this.rig, song.mix)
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
    if (this.options.loop) {
      // The loop end is exclusive, so a chord damped exactly at the end would ring into the next pass.
      // Scheduled before everything else: Tone fires same-time events in the order they were added,
      // and a damp after the first strum or note at tick 0 would cut it off.
      if (items.some((i) => i.kind === 'release' && i.tick === endTick)) transport.schedule((time) => releaseAt(rig, time), 0)
      for (const i of items) if (i.kind === 'noteRelease' && i.tick === endTick) transport.schedule((time) => releaseLeadAt(rig, time, i.string), 0)
    }
    for (const item of items) {
      transport.schedule((time) => {
        if (item.kind === 'strum') strumAt(rig, item.frets, song.tuning, time, { ring: this.stepsToSeconds(item.length / TICKS_PER_STEP) })
        else if (item.kind === 'release') releaseAt(rig, time)
        else if (item.kind === 'note') pluckAt(rig, item.string, item.fret, song.tuning, time, this.stepsToSeconds(item.length / TICKS_PER_STEP))
        else if (item.kind === 'noteRelease') releaseLeadAt(rig, time, item.string)
        else clickAt(rig, time, item.accent)
      }, `${item.tick}i`)
    }

    transport.loop = this.options.loop
    transport.loopStart = 0
    transport.loopEnd = `${endTick}i`
    if (!this.options.loop) {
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
    const ticks = this.state === 'playing' && this.countInEnd == null ? transport.getTicksAtTime(Tone.immediate()) : transport.ticks
    return Math.max(0, ticks / TICKS_PER_STEP)
  }
}

export const player = new Player()
