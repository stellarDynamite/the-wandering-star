const SELECT_PENTATONIC = [261.63, 329.63, 392.0]; // C4, E4, G4
const FREEZE_FROST_CHIME = [987.77, 739.99, 587.33]; // B5 -> F#5 -> D5
const REKINDLE_HARP_SHIMMER = [293.66, 440.0, 659.25]; // D4 -> A4 -> E5
const VICTORY_ARPEGGIO = [261.63, 329.63, 392.0, 493.88]; // C4 -> E4 -> G4 -> B4

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playFilteredTone(params: {
  freqStart: number;
  freqEnd?: number;
  delaySec?: number;
  durationSec: number;
  peakGain?: number;
  type?: OscillatorType;
}): void {
  const ctx = getCtx();
  if (!ctx) return;

  const {
    freqStart,
    freqEnd,
    delaySec = 0,
    durationSec,
    peakGain = 0.035,
    type = 'triangle',
  } = params;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, start + durationSec);
  }

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(750, start);
  filter.Q.setValueAtTime(0.7, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/**
 * Star Hover: Ultra-soft wind-chime tick (880Hz filtered, 40ms).
 */
export function playStarHoverTick(muted: boolean): void {
  if (muted) return;
  try {
    playFilteredTone({
      freqStart: 880,
      durationSec: 0.04,
      peakGain: 0.018,
      type: 'sine',
    });
  } catch {
    // Ignore autoplay blocks
  }
}

/**
 * Star Select: Warm harp pluck (C4 / E4 / G4 pentatonic).
 */
export function playStarSelectPluck(muted: boolean, index: number): void {
  if (muted) return;
  try {
    const freq = SELECT_PENTATONIC[Math.abs(index) % SELECT_PENTATONIC.length];
    playFilteredTone({
      freqStart: freq,
      durationSec: 0.36,
      peakGain: 0.035,
      type: 'triangle',
    });
  } catch {
    // Ignore audio errors
  }
}

/**
 * Freeze Stars (🧊): Delicate glassy descending frost-chime (B5 -> F#5 -> D5).
 */
export function playFreezeFrostChime(muted: boolean): void {
  if (muted) return;
  try {
    FREEZE_FROST_CHIME.forEach((freq, i) => {
      playFilteredTone({
        freqStart: freq,
        delaySec: i * 0.055,
        durationSec: 0.28,
        peakGain: 0.032,
        type: 'sine',
      });
    });
  } catch {
    // Ignore audio errors
  }
}

/**
 * Rekindle Frozen Stars (🔥): Warm cozy ascending harp shimmer (D4 -> A4 -> E5).
 */
export function playRekindleHarpShimmer(muted: boolean): void {
  if (muted) return;
  try {
    REKINDLE_HARP_SHIMMER.forEach((freq, i) => {
      playFilteredTone({
        freqStart: freq,
        delaySec: i * 0.065,
        durationSec: 0.36,
        peakGain: 0.035,
        type: 'triangle',
      });
    });
  } catch {
    // Ignore audio errors
  }
}

/**
 * Submit / Lyra Reply: Gentle crystal notification chime (E4 -> B4).
 */
export function playTutorChime(muted: boolean): void {
  if (muted) return;
  try {
    playFilteredTone({
      freqStart: 329.63,
      durationSec: 0.24,
      peakGain: 0.032,
      type: 'triangle',
    });
    playFilteredTone({
      freqStart: 493.88,
      delaySec: 0.08,
      durationSec: 0.34,
      peakGain: 0.035,
      type: 'triangle',
    });
  } catch {
    // Ignore audio errors
  }
}

/**
 * Awaken Star 31 (Victory): Warm 4-note celestial harp arpeggio (C4 -> E4 -> G4 -> B4).
 */
export function playVictoryArpeggio(muted: boolean): void {
  if (muted) return;
  try {
    VICTORY_ARPEGGIO.forEach((freq, i) => {
      playFilteredTone({
        freqStart: freq,
        delaySec: i * 0.09,
        durationSec: 0.42,
        peakGain: 0.035,
        type: 'triangle',
      });
    });
  } catch {
    // Ignore audio errors
  }
}
