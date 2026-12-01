/**
 * iOS mutes Web Audio when the ringer switch is on silent, because Safari puts
 * it in the "ambient" audio category. Media apps keep playing on silent, so we
 * ask for the "playback" category instead. Must be called during a tap.
 */

let done = false
/** The silent player for older iOS, created once and reused when a play attempt has to be retried. */
let silent: HTMLAudioElement | null = null

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** A short, silent 8 kHz 8-bit mono WAV, built in memory so there's no asset to ship. */
function silentWavUrl(): string {
  const rate = 8000
  const samples = rate / 2
  const buf = new ArrayBuffer(44 + samples)
  const v = new DataView(buf)
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  v.setUint32(4, 36 + samples, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  v.setUint32(16, 16, true) // fmt chunk size
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true) // sample rate
  v.setUint32(28, rate, true) // byte rate
  v.setUint16(32, 1, true) // block align
  v.setUint16(34, 8, true) // bits per sample
  text(36, 'data')
  v.setUint32(40, samples, true)
  new Uint8Array(buf, 44).fill(128) // 8-bit silence is the midpoint
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
}

/** Lets the app's sound play even when an iPhone is on silent, like a music app. Safe to call often. */
export function playThroughSilentSwitch(): void {
  if (done || typeof navigator === 'undefined') return
  done = true

  // Safari 17+: the Audio Session API does exactly this.
  if (navigator.audioSession) {
    try {
      navigator.audioSession.type = 'playback'
    } catch {
      // Unsupported value; nothing more we can do.
    }
    return
  }

  // Older iOS: while an <audio> element plays, the whole page (Web Audio too) is in the playback category.
  if (!isIos()) return
  if (silent) {
    void play(silent)
    return
  }
  const el = (silent = document.createElement('audio'))
  el.src = silentWavUrl()
  el.loop = true
  el.preload = 'auto'
  el.setAttribute('playsinline', '')
  void play(el)
  // Don't hold the audio session (or the lock-screen controls) while the page is in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) el.pause()
    else void play(el)
  })
}

function play(el: HTMLAudioElement): Promise<void> {
  return el.play().catch(() => {
    // Not inside a tap (or interrupted): try again on the next one.
    done = false
  })
}
