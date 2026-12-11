const storageKey = 'sf_sound_enabled'
const defaultGain = 0.1

let soundEnabled = true
let audioContext

try {
  if (typeof window !== 'undefined') {
    soundEnabled = window.localStorage.getItem(storageKey) !== 'false'
  }
} catch {
  soundEnabled = true
}

function getAudioContext() {
  if (!soundEnabled || typeof window === 'undefined') return null

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext
  if (!AudioContextConstructor) return null

  try {
    if (!audioContext || audioContext.state === 'closed') {
      audioContext = new AudioContextConstructor()
    }
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => {})
    }
    return audioContext
  } catch {
    return null
  }
}

function playTone(context, frequency, endFrequency, startAt, duration, volume, waveform = 'sine') {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const endAt = startAt + duration

  oscillator.type = waveform
  oscillator.frequency.setValueAtTime(frequency, startAt)
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, endAt)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.linearRampToValueAtTime(volume, startAt + Math.min(0.006, duration / 4))
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(startAt)
  oscillator.stop(endAt + 0.005)
}

export function getSoundEnabled() {
  return soundEnabled
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled)
  try {
    window.localStorage.setItem(storageKey, String(soundEnabled))
  } catch {
    return soundEnabled
  }
  return soundEnabled
}

export function primeAudio() {
  getAudioContext()
}

export function playClick() {
  const context = getAudioContext()
  if (!context) return
  playTone(context, 600, 250, context.currentTime, 0.04, defaultGain, 'triangle')
}

export function playPop() {
  const context = getAudioContext()
  if (!context) return
  playTone(context, 300, 600, context.currentTime, 0.06, defaultGain, 'sine')
}

export function playAiDone() {
  const context = getAudioContext()
  if (!context) return
  const startAt = context.currentTime
  const notes = [523.25, 659.25, 783.99, 987.77]
  notes.forEach((note, index) => {
    const noteStart = startAt + index * 0.065
    playTone(context, note, note * 1.015, noteStart, 0.055, 0.08)
  })
}

export function playSuccess() {
  const context = getAudioContext()
  if (!context) return
  const startAt = context.currentTime
  playTone(context, 659.25, 659.25 * 1.01, startAt, 0.09, 0.1)
  playTone(context, 880, 880 * 1.01, startAt + 0.09, 0.09, 0.1)
}

export function playDelete() {
  const context = getAudioContext()
  if (!context) return
  playTone(context, 280, 140, context.currentTime, 0.08, defaultGain, 'triangle')
}

export function playError() {
  const context = getAudioContext()
  if (!context) return
  const startAt = context.currentTime
  playTone(context, 220, 185, startAt, 0.065, 0.08, 'triangle')
  playTone(context, 185, 155, startAt + 0.105, 0.065, 0.08, 'triangle')
}
