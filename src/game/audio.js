/**
 * Pure Web Audio API synthesizer for wind ambience, charkhi spool clicks,
 * pech string friction sizzle, snap twang, celebratory cuts, and coin catches.
 */
export function createAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let windFilter = null;
  let sizzleGain = null;
  let sizzleFilter = null;
  let muted = false;
  let unlocked = false;
  let lastClickTime = 0;

  function ensure() {
    if (unlocked && ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);

      // Noise buffer (2 seconds) for wind & friction
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish noise
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      // Ambient wind bed
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 0.8;
      windGain = ctx.createGain();
      windGain.gain.value = 0.06;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();

      // Pech string friction sizzle
      const sizzleSource = ctx.createBufferSource();
      sizzleSource.buffer = noiseBuffer;
      sizzleSource.loop = true;
      sizzleFilter = ctx.createBiquadFilter();
      sizzleFilter.type = 'bandpass';
      sizzleFilter.frequency.value = 2600;
      sizzleFilter.Q.value = 3.2;
      sizzleGain = ctx.createGain();
      sizzleGain.gain.value = 0;
      sizzleSource.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(master);
      sizzleSource.start();

      unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(next) {
    muted = !!next;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.04);
    }
  }

  function updateWind(strength, isPlaying) {
    if (!ctx || !windGain || !windFilter) return;
    const targetVol = isPlaying ? 0.055 + Math.min(strength, 2) * 0.045 : 0.03;
    const targetFreq = 260 + Math.min(strength, 2) * 220;
    windGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.2);
    windFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.25);
  }

  function updateSizzle(intensity) {
    if (!ctx || !sizzleGain || !sizzleFilter) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    sizzleGain.gain.setTargetAtTime(clamped * 0.14, ctx.currentTime, 0.05);
    sizzleFilter.frequency.setTargetAtTime(1900 + clamped * 2300, ctx.currentTime, 0.06);
  }

  function playCharkhiClick(pulling) {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    if (now - lastClickTime < (pulling ? 0.07 : 0.095)) return;
    lastClickTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = pulling ? 640 : 410;
    osc.frequency.setValueAtTime(base + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.032);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function playThumka() {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playCut() {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    // Crisp string snip twang
    const twang = ctx.createOscillator();
    const twangGain = ctx.createGain();
    twang.type = 'sawtooth';
    twang.frequency.setValueAtTime(920, now);
    twang.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    twangGain.gain.setValueAtTime(0.14, now);
    twangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    twang.connect(twangGain);
    twangGain.connect(master);
    twang.start(now);
    twang.stop(now + 0.19);

    // Festive ascending major triad chime (Kai po che!)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.03 + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  function playSnap() {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.28);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  function playCoin() {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  function playLevelUp() {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 987.77, 1046.5];
    fanfare.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  function destroy() {
    try {
      ctx?.close();
    } catch {}
    ctx = null;
    unlocked = false;
  }

  return {
    ensure,
    setMuted,
    isMuted: () => muted,
    updateWind,
    updateSizzle,
    playCharkhiClick,
    playThumka,
    playCut,
    playSnap,
    playCoin,
    playLevelUp,
    destroy,
  };
}
