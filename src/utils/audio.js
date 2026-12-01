// Web Audio API Synthesizer Engine for Cybernetic Audio Feedback

let audioCtx = null;
let soundEnabled = false; // Silent/off by default

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function setSoundEnabled(val) {
  soundEnabled = val;
  try {
    localStorage.setItem('unlocked_sound', val ? 'true' : 'false');
  } catch (e) {}
}

export function getSoundEnabled() {
  try {
    const v = localStorage.getItem('unlocked_sound');
    if (v !== null) return v === 'true';
  } catch (e) {}
  return false; // Silent by default
}

// Ultra-short (<25ms), soft, low-gain tactile mechanical tick
export function playUiClick() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.022);

    // Soft low-gain tactile tick (imperceptible latency, pleasing mechanical response)
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.024);
  } catch (e) {}
}

// Deliberate milestone / lesson completed tick
export function playMilestoneTick() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1760, now + 0.05);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.05);
  } catch (e) {}
}

// Speed change tick
export function playSpeedTick(speed) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = 440 * (speed || 1);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.2, now + 0.06);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  } catch (e) {}
}

// Sci-Fi Harmonic Success Chime
export function playSuccessChime() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Note 1 (E5 - 659.25Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Note 2 (G#5 - 830.61Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(830.61, now + 0.1);
    gain2.gain.setValueAtTime(0.15, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.5);

    // Note 3 (B5 - 987.77Hz bright high chime)
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(987.77, now + 0.22);
    gain3.gain.setValueAtTime(0.18, now + 0.22);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.22);
    osc3.stop(now + 0.7);
  } catch (e) {}
}

// Media Audio Booster Helper (Web Audio Gain Node attached to HTMLMediaElement)
// IMPORTANT: Never attach createMediaElementSource at 1.0x default volume, because hijacking
// the <video> audio pipeline through an AudioContext causes silence if the AudioContext is
// suspended by browser autoplay policy or if a media stream lacks CORS headers.
let mediaSourceMap = new WeakMap();

export function resumeAudioContextIfNeeded() {
  try {
    if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
      audioCtx.resume().catch(() => {});
    }
  } catch (e) {}
}

export function setupAudioBooster(videoEl, boostMultiplier = 1.0) {
  try {
    if (!videoEl) return null;

    let nodeObj = mediaSourceMap.get(videoEl);

    // Leave native HTML5 <video> audio untouched at normal (1.0x) volume
    if (!nodeObj && (!boostMultiplier || boostMultiplier <= 1.01)) {
      return null;
    }

    const ctx = getAudioContext();
    if (!ctx) return null;

    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }

    if (!nodeObj) {
      const source = ctx.createMediaElementSource(videoEl);
      const gainNode = ctx.createGain();
      source.connect(gainNode);
      gainNode.connect(ctx.destination);

      nodeObj = { source, gainNode };
      mediaSourceMap.set(videoEl, nodeObj);
    }

    if (nodeObj && nodeObj.gainNode) {
      nodeObj.gainNode.gain.setValueAtTime(boostMultiplier, ctx.currentTime);
    }
    return nodeObj;
  } catch (e) {
    console.warn('Audio booster could not be attached:', e);
    return null;
  }
}
