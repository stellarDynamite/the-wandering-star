const SELECT_PENTATONIC = [261.63, 329.63, 392.0] as const;
const FREEZE_FROST_CHIME = [987.77, 739.99, 587.33] as const;
const REKINDLE_HARP_SHIMMER = [293.66, 440.0, 659.25] as const;
const VICTORY_ARPEGGIO = [261.63, 329.63, 392.0, 493.88] as const;

let sharedCtx: AudioContext | null = null;
let sharedFilter: BiquadFilterNode | null = null;

interface WebkitAudioWindow {
  webkitAudioContext?: typeof AudioContext;
}

function getAudioChain(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as WebkitAudioWindow).webkitAudioContext;
  if (!Ctx) return null;

  if (!sharedCtx) {
    sharedCtx = new Ctx();
    sharedFilter = sharedCtx.createBiquadFilter();
    sharedFilter.type = 'lowpass';
    sharedFilter.frequency.setValueAtTime(750, sharedCtx.currentTime);
    sharedFilter.Q.setValueAtTime(0.7, sharedCtx.currentTime);
    sharedFilter.connect(sharedCtx.destination);
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return {
    ctx: sharedCtx,
    destination: sharedFilter ?? sharedCtx.destination,
  };
}

function playFilteredTone(params: {
  freqStart: number;
  delaySec?: number;
  durationSec: number;
  peakGain?: number;
  type?: OscillatorType;
}): void {
  const chain = getAudioChain();
  if (!chain) return;

  const { ctx, destination } = chain;
  const { freqStart, delaySec = 0, durationSec, peakGain = 0.035, type = 'triangle' } = params;
  const start = ctx.currentTime + delaySec;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

function playSequence(
  muted: boolean,
  notes: readonly number[],
  stepSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType
): void {
  if (muted) return;
  try {
    notes.forEach((freqStart, i) => {
      playFilteredTone({
        freqStart,
        delaySec: i * stepSec,
        durationSec,
        peakGain,
        type,
      });
    });
  } catch {
    // Ignore audio autoplay or sandbox restrictions
  }
}

/** Play ultra-soft wind-chime tick on star hover. */
export function playStarHoverTick(muted: boolean): void {
  if (muted) return;
  try {
    playFilteredTone({ freqStart: 880, durationSec: 0.04, peakGain: 0.018, type: 'sine' });
  } catch {
    // Ignore autoplay blocks
  }
}

/** Play warm harp pluck from the C-major pentatonic scale when selecting a star. */
export function playStarSelectPluck(muted: boolean, index: number): void {
  if (muted) return;
  try {
    const freqStart = SELECT_PENTATONIC[Math.abs(index) % SELECT_PENTATONIC.length];
    playFilteredTone({ freqStart, durationSec: 0.36, peakGain: 0.035, type: 'triangle' });
  } catch {
    // Ignore autoplay blocks
  }
}

/** Play glassy descending frost chime when freezing eliminated stars. */
export function playFreezeFrostChime(muted: boolean): void {
  playSequence(muted, FREEZE_FROST_CHIME, 0.055, 0.28, 0.032, 'sine');
}

/** Play ascending harp shimmer when rekindling frozen stars. */
export function playRekindleHarpShimmer(muted: boolean): void {
  playSequence(muted, REKINDLE_HARP_SHIMMER, 0.065, 0.36, 0.035, 'triangle');
}

/** Play gentle crystal notification chime for Lyra's reply. */
export function playTutorChime(muted: boolean): void {
  playSequence(muted, [329.63, 493.88], 0.08, 0.3, 0.034, 'triangle');
}

/** Play 4-note celestial harp arpeggio upon awakening Star 31. */
export function playVictoryArpeggio(muted: boolean): void {
  playSequence(muted, VICTORY_ARPEGGIO, 0.09, 0.42, 0.035, 'triangle');
}
