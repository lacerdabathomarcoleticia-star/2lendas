/* =========================================================
   AUDIO — efeitos sonoros e música sintetizados (Web Audio)
   Nenhum arquivo externo é necessário. Para trocar por sons
   reais, coloque arquivos em /assets/sounds e toque-os aqui.
   ========================================================= */
(function () {
  const CD = (window.CD = window.CD || {});

  let ctx = null, master = null, noiseBuf = null;
  let muted = false, musicTimer = null, nextNote = 0, step = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.45;
    master.connect(ctx.destination);
    // buffer de ruído branco (bateria / explosões)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Toca um tom simples. */
  function tone(freq, dur, type = 'square', vol = 0.15, slide = 0, delay = 0, at = null) {
    if (!ctx || muted) return;
    const t = at !== null ? at : ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  /** Ruído filtrado (chimbal, explosão). */
  function noise(dur, vol = 0.2, hp = 0, delay = 0, at = null) {
    if (!ctx || muted) return;
    const t = at !== null ? at : ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let node = s;
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; s.connect(f); node = f; }
    node.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const sfx = {
    click() { tone(700, 0.05, 'square', 0.08); },
    step() { noise(0.03, 0.03, 3000); },
    collect() { tone(523, 0.08, 'square', 0.12); tone(784, 0.08, 'square', 0.12, 0, 0.07); tone(1046, 0.16, 'square', 0.12, 0, 0.14); },
    flag() { tone(440, 0.06, 'triangle', 0.15); tone(660, 0.08, 'triangle', 0.15, 0, 0.06); },
    boom() { noise(0.9, 0.45, 0); tone(220, 0.8, 'sawtooth', 0.25, -190); tone(880, 0.5, 'sine', 0.12, 600, 0.05); },
    wrong() { tone(311, 0.16, 'sawtooth', 0.15); tone(207, 0.35, 'sawtooth', 0.15, 0, 0.16); },
    heart() { tone(660, 0.09, 'sine', 0.15, 0); tone(990, 0.18, 'sine', 0.15, 200, 0.08); },
    talk() { tone(380 + Math.random() * 260, 0.035, 'square', 0.04); },
    level() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.14, 'square', 0.1, 0, i * 0.09)); },
    win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.16, 'square', 0.11, 0, i * 0.11)); },
    lose() { [392, 349, 311, 233].forEach((f, i) => tone(f, 0.3, 'triangle', 0.2, 0, i * 0.24)); },
    tick() { tone(1200, 0.03, 'square', 0.05); },
  };

  /* ---------- música: batida eletrônica em loop ---------- */
  const BASS = [45, 45, 57, 45, 48, 48, 60, 50, 43, 43, 55, 43, 47, 47, 59, 52];
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function schedule(s, t) {
    if (muted) return;
    const beat = s % 4;
    if (beat === 0) { tone(150, 0.18, 'sine', 0.5, -110, 0, t); }        // bumbo
    if (beat === 2) { noise(0.12, 0.08, 1500, 0, t); }                       // caixa
    noise(0.03, 0.035, 7000, 0, t + 0.0);                                    // chimbal
    if (s % 2 === 0) tone(midi(BASS[(s / 2) % 16]), 0.2, 'sawtooth', 0.06, 0, 0, t);
    if (s % 16 === 14) tone(midi(BASS[(s / 2) % 16] + 24), 0.1, 'square', 0.03, 0, 0, t);
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    const stepDur = 60 / 122 / 2; // colcheias a 122 BPM
    nextNote = ctx.currentTime + 0.1;
    musicTimer = setInterval(() => {
      while (nextNote < ctx.currentTime + 0.25) { schedule(step, nextNote); nextNote += stepDur; step++; }
    }, 60);
  }
  function stopMusic() { clearInterval(musicTimer); musicTimer = null; }

  CD.Audio = {
    init, sfx, startMusic, stopMusic,
    play(name) { if (sfx[name]) sfx[name](); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
})();
