// Web Audio API Helper for Media Player Gain Booster

let audioCtx = null;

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

export function playUiClick() {}
export function playSpeedTick() {}
export function playSuccessChime() {}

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
