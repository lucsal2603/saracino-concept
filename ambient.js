/* Suono d'ambiente generato dal vivo (Web Audio), nessun file audio.
   Ricostruito sul carattere di quello di Immersive Garden: un "vento" morbido filtrato sotto i 650 Hz,
   un pad lento in si bemolle minore che respira, una raffica d'aria ogni ~20 secondi.
   Differenza voluta: niente bassi (tutto quello che sta sotto i ~180 Hz viene tagliato). */

const PAD = [ /* si bemolle minore con nona e undicesima: Db4 F4 Ab4 Bb4 C5 Db5 F5 Ab5 Bb5 Eb6 F6 */
  277.18, 349.23, 415.30, 466.16, 523.25, 554.37, 698.46, 830.61, 932.33, 1244.51, 1396.91
];
const GLINT = [1396.91, 1661.22, 1864.66, 2217.46, 2793.83];   /* F6 Ab6 Bb6 Db7 F7 */

function noiseBuffer(ctx, seconds = 6) {
  const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;   /* rumore rosa (Paul Kellet) */
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    /* raccordo morbido tra fine e inizio, così il loop non scatta */
    const f = ctx.sampleRate * 0.2;
    for (let i = 0; i < f; i++) { const t = i / f; d[len - f + i] = d[len - f + i] * (1 - t) + d[i] * t; }
  }
  return buf;
}
function impulse(ctx, seconds = 5.5, decay = 2.4) {
  const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export class Ambient {
  constructor() { this.ctx = null; this.on = false; }

  start() {
    if (this.ctx) return;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const out = this.master = ctx.createGain(); out.gain.value = 0;
    /* niente bassi: due passa-alto in serie (24 dB/ottava) + un tetto morbido sugli acuti */
    const hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
    hp1.type = hp2.type = 'highpass'; hp1.frequency.value = hp2.frequency.value = 180; hp1.Q.value = hp2.Q.value = 0.6;
    lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.5;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    out.connect(hp1).connect(hp2).connect(lp).connect(comp).connect(ctx.destination);

    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx);
    const wet = ctx.createGain(); wet.gain.value = 0.6; verb.connect(wet).connect(out);
    const dry = ctx.createGain(); dry.gain.value = 0.55; dry.connect(out);
    this.bus = ctx.createGain(); this.bus.connect(dry); this.bus.connect(verb);

    const nb = this.nb = noiseBuffer(ctx);

    /* 1. aria di fondo: rumore rosa filtrato sotto ~650 Hz, due sorgenti larghe nello stereo */
    for (const pan of [-0.65, 0.65]) {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; src.loopStart = Math.random() * 3;
      const l1 = ctx.createBiquadFilter(), l2 = ctx.createBiquadFilter(), h = ctx.createBiquadFilter();
      l1.type = l2.type = 'lowpass'; l1.frequency.value = 640; l2.frequency.value = 700; l1.Q.value = 0.4; l2.Q.value = 0.3;
      h.type = 'highpass'; h.frequency.value = 210;
      const g = ctx.createGain(); g.gain.value = 0.34;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.045 + Math.random() * 0.03; lg.gain.value = 0.12;
      lfo.connect(lg).connect(g.gain); lfo.start();
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      src.connect(l1).connect(l2).connect(h).connect(g).connect(p).connect(this.bus);
      src.start(0, Math.random() * 4);
    }

    /* 2. pad che respira: ogni nota è una coppia di seni appena scordati, con il suo lento crescere e calare */
    PAD.forEach((f, i) => {
      const g = ctx.createGain(); g.gain.value = 0;
      const amp = 0.05 * Math.pow(466 / f, 0.85) * (i % 3 === 1 ? 0.8 : 1);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.025 + Math.random() * 0.06; lg.gain.value = amp * 0.55;
      const off = ctx.createConstantSource(); off.offset.value = amp * 0.6;
      lfo.connect(lg).connect(g.gain); off.connect(g.gain); lfo.start(); off.start();
      const p = ctx.createStereoPanner(); p.pan.value = Math.sin(i * 2.4) * 0.7;
      for (const cents of [-5, 4]) {
        const o = ctx.createOscillator(); o.type = i < 4 ? 'triangle' : 'sine';
        o.frequency.value = f; o.detune.value = cents + (Math.random() - 0.5) * 3;
        o.connect(g); o.start();
      }
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1800;
      g.connect(soft).connect(p).connect(this.bus);
    });

    this._gust(4);
    this._glint(6);
  }

  /* 3. raffica d'aria: banda di rumore che sale e scende con un tremolio, ogni ~18-24 s */
  _gust(delay) {
    const ctx = this.ctx;
    this._gt = setTimeout(() => {
      if (!this.ctx) return;
      const t = ctx.currentTime, dur = 7 + Math.random() * 3;
      const src = ctx.createBufferSource(); src.buffer = this.nb; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(240, t); bp.frequency.linearRampToValueAtTime(430, t + dur * 0.45); bp.frequency.linearRampToValueAtTime(280, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.55, t + dur * 0.35); g.gain.setValueAtTime(0.55, t + dur * 0.55); g.gain.linearRampToValueAtTime(0, t + dur);
      const flutter = ctx.createGain(), fl = ctx.createOscillator(), fg = ctx.createGain();
      fl.frequency.value = 6 + Math.random() * 4; fg.gain.value = 0.25; flutter.gain.value = 0.75;
      fl.connect(fg).connect(flutter.gain);
      const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-0.5, t); p.pan.linearRampToValueAtTime(0.5, t + dur);
      src.connect(bp).connect(g).connect(flutter).connect(p).connect(this.bus);
      src.start(t, Math.random() * 3); fl.start(t); src.stop(t + dur + 0.1); fl.stop(t + dur + 0.1);
      this._gust(18 + Math.random() * 6);
    }, delay * 1000);
  }

  /* piccole note alte che compaiono e svaniscono piano */
  _glint(delay) {
    this._lt = setTimeout(() => {
      if (!this.ctx) return;
      this.note(GLINT[Math.floor(Math.random() * GLINT.length)], 0.018, 1.8, 7);
      this._glint(7 + Math.random() * 8);
    }, delay * 1000);
  }

  note(f, vol = 0.02, attack = 0.01, release = 2.2) {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f; o2.frequency.value = f * 2.001; o.type = 'sine'; o2.type = 'sine';
    const g2 = ctx.createGain(); g2.gain.value = 0.12;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
    o.connect(g); o2.connect(g2).connect(g); g.connect(this.bus);
    o.start(t); o2.start(t); o.stop(t + attack + release + 0.1); o2.stop(t + attack + release + 0.1);
  }
  hover() { this.note([1244.51, 1396.91, 1661.22][Math.floor(Math.random() * 3)], 0.022, 0.012, 1.6); }

  /* soffio lungo per l'ingresso nel vagone */
  whoosh() {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.nb;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 1.4); bp.frequency.exponentialRampToValueAtTime(420, t + 3.2);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 3.4);
    src.connect(bp).connect(g).connect(this.bus); src.start(t); src.stop(t + 3.5);
    [932.33, 1396.91, 1864.66].forEach((f, i) => setTimeout(() => this.note(f, 0.02, 0.4, 4), 300 + i * 260));
  }

  setOn(on) {
    this.on = on;
    if (!this.ctx) { if (on) this.start(); else return; }
    const g = this.master.gain, t = this.ctx.currentTime;
    if (on && this.ctx.state === 'suspended') this.ctx.resume();
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(on ? 0.9 : 0, t + (on ? 2.5 : 0.8));
  }
}
