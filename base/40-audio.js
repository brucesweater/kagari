'use strict';
/* KAGARI sound (page only). Everything is synthesised: Web Audio node graphs for one-shots, JS-built looping buffers for beds,
   Karplus-Strong koto, breathy bamboo flute, taiko and drone for the generative score.
   K.audio.init() after a gesture; play(name,{at,vol,rate,size}); loop(id,name,{at,vol}); stopLoop(id); music(mood|'auto'); setOn(bool);
   setVol({sfx,music,amb}); update(dt) (called by 41-ui every frame: ambience, music clock, footsteps, listener).
   Tests: K.audio.render(name,opts,secs) / renderMusic(mood,secs) / renderAmb(name,secs) -> Promise<stats> using OfflineAudioContext. */
if (K.IS_PAGE) {
  const A = K.audio = {};
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, on = true, live = null;            // live = {c, out, sfx, mus, amb}
  const vol = { sfx: .85, music: .5, amb: .7 };
  const rnd = Math.random, R = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  /* ---------- noise and shared buffers, one set per context ---------- */
  const CACHE = new WeakMap();
  const cache = c => { let o = CACHE.get(c); if (!o) { o = {}; CACHE.set(c, o); } return o; };
  const noiseBufs = c => {
    const C = cache(c); if (C.noise) return C.noise;
    const len = c.sampleRate * 2, mk = () => c.createBuffer(1, len, c.sampleRate), w = mk(), p = mk(), b = mk(), W = w.getChannelData(0), P = p.getChannelData(0), B = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, br = 0;
    for (let i = 0; i < len; i++) { const x = rnd() * 2 - 1; W[i] = x;
      b0 = .99886 * b0 + x * .0555179; b1 = .99332 * b1 + x * .0750759; b2 = .969 * b2 + x * .153852; b3 = .8665 * b3 + x * .3104856; b4 = .55 * b4 + x * .5329522; b5 = -.7616 * b5 - x * .016898;
      P[i] = (b0 + b1 + b2 + b3 + b4 + b5 + x * .5362) * .11; br = (br + .02 * x) / 1.02; B[i] = br * 3.5; }
    // make the loop seams smooth
    for (const D of [W, P, B]) { const F = 2000; for (let i = 0; i < F; i++) { const k = i / F; D[len - F + i] = D[len - F + i] * (1 - k) + D[i] * k; } }
    return C.noise = { w, p, b };
  };

  /* ---------- tiny node helpers ---------- */
  const G = (c, v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const flt = (c, type, f, Q = .7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; };
  const chain = (...n) => { for (let i = 0; i + 1 < n.length; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  // attack-decay envelope that starts and ends at exactly 0 (no clicks)
  const env = (p, t, a, peak, d) => { peak = Math.max(1e-4, peak); p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(peak * 1e-3, t + a + d); p.linearRampToValueAtTime(0, t + a + d + .02); };
  const nz = (c, t, dur, kind = 'w') => { const s = c.createBufferSource(); s.buffer = noiseBufs(c)[kind]; s.loop = true; s.start(t, rnd() * 1.6); s.stop(t + dur + .06); return s; };
  // filtered noise burst
  const burst = (c, out, t, o) => {
    const a = o.a ?? .002, d = o.d ?? .1, s = nz(c, t, a + d + .05, o.kind || 'w'), b = flt(c, o.type || 'bandpass', o.f || 1000, o.Q ?? 1), g = G(c);
    if (o.f2) b.frequency.exponentialRampToValueAtTime(o.f2, t + a + (o.fd ?? d));
    env(g.gain, t, a, o.v ?? .5, d); chain(s, b, g, out); if (o.pan !== undefined && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.disconnect(); chain(g, p, out); }
    return t + a + d;
  };
  // oscillator tone with optional pitch glide
  const tone = (c, out, t, o) => {
    const a = o.a ?? .002, d = o.d ?? .3, x = c.createOscillator(), g = G(c); x.type = o.type || 'sine'; x.frequency.setValueAtTime(o.f, t);
    if (o.f2) x.frequency.exponentialRampToValueAtTime(o.f2, t + (o.fd ?? d)); if (o.det) x.detune.value = o.det;
    env(g.gain, t, a, o.v ?? .4, d); let n = chain(x, g); if (o.lp) n = chain(n, flt(c, 'lowpass', o.lp, .7)); n.connect(out); x.start(t); x.stop(t + a + d + .06); return t + a + d;
  };
  // a struck resonant body: several partials with their own decays (bells, chimes, metal, glass)
  const partials = (c, out, t, f0, list, o = {}) => { let end = t; for (const [r, v, d, det] of list) end = Math.max(end, tone(c, out, t, { f: f0 * r, v: v * (o.v ?? 1), d: d * (o.dm ?? 1), a: o.a ?? .003, det: det || 0, type: 'sine' })); return end; };
  const crackles = (c, out, t, n, span, o) => { let end = t; for (let i = 0; i < n; i++) { const tt = t + Math.pow(rnd(), o.pow ?? 1.6) * span; end = Math.max(end, burst(c, out, tt, { f: R(o.f0, o.f1), Q: o.Q ?? 2, d: R(o.d0 ?? .01, o.d1 ?? .04), v: (o.v ?? .3) * R(.4, 1), type: o.type })); } return end; };

  /* ---------- the sounds: (c, out, t, o) -> end time. o.size 0..2, o.rate pitch ---------- */
  const S = {};
  const sz = o => clamp(o.size ?? 1, .2, 2.5);
  S.step_wood = (c, out, t, o) => { const r = o.rate || 1; tone(c, out, t, { f: R(150, 200) * r, f2: 110 * r, d: .07, v: .22 }); return burst(c, out, t, { f: R(700, 1100) * r, Q: 1.5, d: .05, v: .28 }); };
  S.step_stone = (c, out, t, o) => { burst(c, out, t, { type: 'highpass', f: 2600, a: .003, d: .025, v: .12 }); return burst(c, out, t, { f: R(380, 520), Q: 1.2, d: .045, v: .25 }); };
  S.step_earth = (c, out, t) => { burst(c, out, t, { type: 'lowpass', f: 520, d: .07, v: .8, kind: 'p' }); return burst(c, out, t + .01, { f: 1600, Q: .8, d: .04, v: .12 }); };
  S.step_grass = (c, out, t) => { burst(c, out, t, { type: 'highpass', f: 2400, a: .015, d: .11, v: .14 }); return burst(c, out, t, { type: 'lowpass', f: 300, d: .05, v: .22, kind: 'p' }); };
  S.step_water = (c, out, t) => { burst(c, out, t, { f: 900, f2: 2500, Q: 1.5, a: .01, d: .14, v: .22 }); return tone(c, out, t + .03, { f: R(500, 800), f2: R(1100, 1500), fd: .05, d: .06, v: .08 }); };
  S.jump = (c, out, t) => burst(c, out, t, { f: 500, f2: 1400, Q: 1, a: .03, d: .16, v: .32 });
  S.land = (c, out, t, o) => { const s = sz(o); tone(c, out, t, { f: 120 / Math.sqrt(s), f2: 55, d: .14, v: .35 * s }); return burst(c, out, t, { type: 'lowpass', f: 700, d: .16 * s, v: .3, kind: 'p' }); };
  S.roll = (c, out, t) => { burst(c, out, t, { type: 'lowpass', f: 600, a: .03, d: .35, v: .3, kind: 'p' }); return burst(c, out, t, { f: 1800, Q: .7, a: .04, d: .25, v: .08 }); };
  // breaking: each kind has a body, crackle and debris tail; size scales pitch and length
  S.break_wood = (c, out, t, o) => { const s = sz(o); burst(c, out, t, { f: R(1300, 2000) / Math.sqrt(s), Q: 1.4, d: .05, v: .45 });
    tone(c, out, t, { f: R(130, 210) / s, f2: R(70, 100) / s, d: .18 * s, v: .35 });
    burst(c, out, t + .01, { type: 'lowpass', f: 900, d: .25 * s, v: .25, kind: 'p' });
    return crackles(c, out, t + .02, Math.round(4 + 7 * s), .35 * s, { f0: 1200, f1: 4200, Q: 3, v: .2 }); };
  S.creak = (c, out, t, o) => { const s = sz(o), x = c.createOscillator(), g = G(c), b = flt(c, 'bandpass', 900, 3), l = c.createOscillator(), lg = G(c, 30); x.type = 'sawtooth'; x.frequency.setValueAtTime(R(70, 110) / s, t); x.frequency.linearRampToValueAtTime(R(50, 70) / s, t + 1.2 * s);
    l.frequency.value = R(18, 30); chain(l, lg, x.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .25); g.gain.linearRampToValueAtTime(.08, t + .9 * s); g.gain.linearRampToValueAtTime(0, t + 1.3 * s); chain(x, b, g, out); x.start(t); l.start(t); x.stop(t + 1.4 * s); l.stop(t + 1.4 * s); return t + 1.3 * s; };
  S.break_stone = (c, out, t, o) => { const s = sz(o); tone(c, out, t, { f: 90 / Math.sqrt(s), f2: 45, d: .2 * s, v: .4 });
    burst(c, out, t, { type: 'lowpass', f: 2200 / Math.sqrt(s), d: .3 * s, v: .45, kind: 'p' });
    return crackles(c, out, t + .03, Math.round(6 + 10 * s), .6 * s, { f0: 1800, f1: 5000, Q: 1.5, v: .16, d0: .005, d1: .02 }); };
  S.break_glass = (c, out, t, o) => { const s = sz(o); let end = burst(c, out, t, { type: 'highpass', f: 3500, a: .005, d: .35 * s, v: .22 });
    for (let i = 0; i < 6 + 8 * s; i++) end = Math.max(end, tone(c, out, t + Math.pow(rnd(), 1.8) * .5 * s, { f: R(2400, 7200), d: R(.08, .35), v: R(.03, .08) }));
    tone(c, out, t, { f: R(1800, 2400), d: .5, v: .06 }); return end; };
  S.break_earth = (c, out, t, o) => { const s = sz(o); tone(c, out, t, { f: 70, f2: 40, d: .25 * s, v: .3 }); burst(c, out, t, { type: 'lowpass', f: 380, a: .01, d: .4 * s, v: .5, kind: 'b' }); return crackles(c, out, t + .05, Math.round(4 + 6 * s), .4 * s, { f0: 500, f1: 1500, Q: 1, v: .12, type: 'lowpass' }); };
  S.break_leaf = (c, out, t, o) => { const s = sz(o); crackles(c, out, t, Math.round(10 * s), .3 * s, { f0: 2500, f1: 6000, Q: 1, v: .08, d0: .01, d1: .03 }); return burst(c, out, t, { type: 'highpass', f: 2000, a: .02, d: .45 * s, v: .18 }); };
  S.break_cloth = (c, out, t, o) => { const s = sz(o), n = nz(c, t, .5 * s), b = flt(c, 'bandpass', 1400, 1.2), g = G(c), am = c.createOscillator(), ag = G(c, .5), base = G(c, 1);
    b.frequency.exponentialRampToValueAtTime(3200, t + .4 * s); am.type = 'sawtooth'; am.frequency.setValueAtTime(30, t); am.frequency.linearRampToValueAtTime(70, t + .4 * s);
    chain(n, b, base, g, out); chain(am, ag, base.gain); env(g.gain, t, .03, .3, .4 * s); am.start(t); am.stop(t + .5 * s + .1); return t + .45 * s; };
  S.break_metal = (c, out, t, o) => { const s = sz(o), f = R(280, 420) / s; burst(c, out, t, { type: 'highpass', f: 2000, a: .004, d: .05, v: .25 });
    return partials(c, out, t, f, [[1, .14, 1.4], [2.76, .1, .9], [5.4, .07, .6], [8.93, .05, .35], [1.01, .08, 1.6, 6]], { dm: s, a: .005 }); };
  S.collapse = (c, out, t, o) => { const s = sz(o), L = 2.6 + 1.6 * s, n = nz(c, t, L, 'b'), b = flt(c, 'lowpass', 260), g = G(c);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .25); g.gain.setTargetAtTime(.5, t + .4, .6); g.gain.setTargetAtTime(0, t + L * .55, L * .18); g.gain.linearRampToValueAtTime(0, t + L);
    b.frequency.setValueAtTime(500, t); b.frequency.exponentialRampToValueAtTime(140, t + L); chain(n, b, g, out);
    for (let i = 0; i < 5 + 3 * s; i++) { const tt = t + Math.pow(rnd(), 1.4) * L * .7; tone(c, out, tt, { f: R(60, 110), f2: 38, d: R(.15, .35), v: R(.15, .3) }); }
    crackles(c, out, t + .05, Math.round(14 + 12 * s), L * .75, { f0: 900, f1: 4000, Q: 1.8, v: .2, d0: .01, d1: .05 });
    S.break_wood(c, out, t, { size: s }); return t + L; };
  S.thud = (c, out, t, o) => { const s = sz(o); tone(c, out, t, { f: 95 / Math.sqrt(s), f2: 42, d: .22 * s, v: .5 }); return burst(c, out, t, { type: 'lowpass', f: 500, d: .14 * s, v: .35, kind: 'p' }); };
  S.whoosh = (c, out, t, o) => { const r = o.rate || 1; return burst(c, out, t, { f: 400 * r, f2: 2600 * r, fd: .22, Q: 1.3, a: .12, d: .26, v: .6, kind: 'p' }); };
  S.slice = (c, out, t, o) => { const r = o.rate || 1; burst(c, out, t, { f: 3000 * r, f2: 8000, Q: 2, a: .01, d: .1, v: .3 }); return tone(c, out, t + .01, { f: R(2900, 3400) * r, d: .25, v: .05 }); };
  S.fire_burst = (c, out, t, o) => { const s = sz(o); burst(c, out, t, { type: 'lowpass', f: 200, f2: 2600, fd: .15, Q: 1, a: .04, d: .7 * s, v: .6, kind: 'p' });
    tone(c, out, t, { f: 70, f2: 45, d: .4, v: .25 }); return crackles(c, out, t + .1, Math.round(10 * s), .8 * s, { f0: 1500, f1: 5000, Q: 3, v: .14, d0: .004, d1: .015 }); };
  S.water_burst = (c, out, t, o) => { const s = sz(o); burst(c, out, t, { f: 2500, f2: 500, Q: .8, a: .02, d: .6 * s, v: .5 });
    burst(c, out, t, { type: 'lowpass', f: 400, a: .01, d: .3, v: .35, kind: 'p' });
    let end = t; for (let i = 0; i < 6 * s + 3; i++) end = Math.max(end, tone(c, out, t + .05 + rnd() * .6 * s, { f: R(400, 900), f2: R(1000, 2000), fd: .04, d: .05, v: .07 })); return Math.max(end, t + .62 * s); };
  S.freeze = (c, out, t) => { burst(c, out, t, { type: 'highpass', f: 6000, f2: 2000, a: .05, d: .8, v: .14 });
    let end = t; for (let i = 0; i < 16; i++) end = Math.max(end, tone(c, out, t + i * .045 + rnd() * .03, { f: R(3000, 6000) * (1 - i / 40), d: R(.1, .3), v: .05 }));
    tone(c, out, t, { f: 1400, f2: 900, d: 1, v: .05, type: 'triangle' }); return end + .2; };
  S.thunder = (c, out, t, o) => { const s = sz(o), L = 4 + 2 * s; burst(c, out, t, { type: 'highpass', f: 1500, a: .015, d: .2, v: .5 });
    const n = nz(c, t, L, 'b'), b = flt(c, 'lowpass', 600), g = G(c), lfo = c.createOscillator(), lg = G(c, .25); lfo.frequency.value = R(1.5, 3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95, t + .08); g.gain.setTargetAtTime(.45, t + .3, .5); g.gain.setTargetAtTime(0, t + L * .4, L * .2); g.gain.linearRampToValueAtTime(0, t + L);
    b.frequency.setValueAtTime(1600, t); b.frequency.exponentialRampToValueAtTime(110, t + L * .8); chain(lfo, lg, g.gain); chain(n, b, g, out); lfo.start(t); lfo.stop(t + L + .05);
    crackles(c, out, t, 8, .5, { f0: 300, f1: 1200, Q: 1, v: .3, type: 'lowpass' }); return t + L; };
  S.gust = (c, out, t, o) => { const s = sz(o); return burst(c, out, t, { f: 300, f2: 1100, fd: .7 * s, Q: 1.6, a: .35 * s, d: 1 * s, v: .45, kind: 'p' }); };
  // temple bell: struck metal with a long hum, beating partial pairs (the slow "wow" of a big bell), size picks the pitch
  S.bell = (c, out, t, o) => { const s = sz(o), f = (o.f || 220) / s, dm = .7 + .6 * s;
    burst(c, out, t, { type: 'lowpass', f: 900, d: .12, v: .35, kind: 'p' });
    return partials(c, out, t, f, [[.5, .22, 9], [.502, .14, 9.5], [1, .2, 6], [1.003, .12, 6.4], [1.19, .1, 4.4], [1.5, .07, 3.5], [2, .08, 3], [2.004, .05, 2.8], [2.66, .05, 2.2], [3.01, .04, 1.6], [4.16, .03, 1], [5.43, .02, .6]], { dm, v: .8, a: .004 }); };
  S.resonance = (c, out, t) => { let end = t; const f = R(300, 360); for (const [r, v] of [[1, .12], [1.5, .08], [2, .06], [3.01, .04]]) {
      const x = c.createOscillator(), g = G(c), tr = c.createOscillator(), tg = G(c, .04); x.frequency.setValueAtTime(f * r, t); x.frequency.exponentialRampToValueAtTime(f * r * 1.06, t + 1.6); tr.frequency.value = 7 + r;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .5); g.gain.setValueAtTime(v, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 2); chain(tr, tg, g.gain); chain(x, g, out); x.start(t); tr.start(t); x.stop(t + 2.05); tr.stop(t + 2.05); end = t + 2; }
    return end; };
  const PENTA = [0, 2, 4, 7, 9];
  S.gold_chime = (c, out, t, o) => { const f0 = 880 * (o.rate || 1); let end = t; const k = Math.floor(rnd() * 3);
    for (let i = 0; i < 4; i++) end = Math.max(end, partials(c, out, t + i * .07, f0 * Math.pow(2, PENTA[(k + i) % 5] / 12), [[1, .1, 1.2], [2.76, .04, .5], [5.4, .02, .25]])); return end; };
  S.rebuild = (c, out, t, o) => { const L = 1.4 * sz(o), n = nz(c, t, L, 'w'), b = flt(c, 'bandpass', 800, 2), g = G(c);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.002, t + .05); g.gain.exponentialRampToValueAtTime(.28, t + L - .02); g.gain.linearRampToValueAtTime(0, t + L);
    b.frequency.setValueAtTime(400, t); b.frequency.exponentialRampToValueAtTime(6000, t + L); chain(n, b, g, out);
    for (let i = 0; i < 6; i++) { const x = c.createOscillator(), gg = G(c), tt = t + L * i / 8; x.frequency.value = 660 * Math.pow(2, PENTA[i % 5] / 12 + Math.floor(i / 5)); gg.gain.setValueAtTime(0, tt); gg.gain.linearRampToValueAtTime(.04, t + L - .03); gg.gain.linearRampToValueAtTime(0, t + L); chain(x, gg, out); x.start(tt); x.stop(t + L + .02); }
    S.gold_chime(c, out, t + L, { rate: 1 }); return t + L + 1.2; };
  S.jar = (c, out, t) => { burst(c, out, t, { f: 420, Q: 9, d: .5, v: .5, kind: 'p' }); tone(c, out, t, { f: 210, d: .4, v: .2 }); return burst(c, out, t, { f: 2200, Q: 2, d: .03, v: .2 }); };
  S.quake = (c, out, t, o) => { const s = sz(o), L = 2.2 * s + 1, n = nz(c, t, L, 'b'), b = flt(c, 'lowpass', 140), g = G(c), sh = c.createOscillator(), sg = G(c, .35);
    sh.frequency.value = 9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95, t + .4); g.gain.setTargetAtTime(0, t + L * .55, L * .15); g.gain.linearRampToValueAtTime(0, t + L);
    chain(sh, sg, g.gain); chain(n, b, g, out); sh.start(t); sh.stop(t + L + .05); tone(c, out, t, { f: 38, f2: 30, a: .3, d: L, v: .35 });
    crackles(c, out, t + .3, 10, L * .7, { f0: 600, f1: 2500, Q: 1.4, v: .15 }); return t + L; };
  S.hurt = (c, out, t) => { tone(c, out, t, { f: 160, f2: 70, d: .16, v: .4 }); return burst(c, out, t, { f: 900, Q: 1, d: .08, v: .3 }); };
  S.kill = (c, out, t) => { tone(c, out, t, { f: 120, f2: 40, d: .5, v: .5 }); burst(c, out, t, { type: 'lowpass', f: 600, d: .3, v: .4, kind: 'p' }); return tone(c, out, t + .05, { f: 440, f2: 220, d: .6, v: .06, type: 'triangle' }); };
  // interface: soft wood tick, pluck up, pluck down (koto-like)
  S.ui_move = (c, out, t) => { tone(c, out, t, { f: 1250, d: .045, v: .1 }); return burst(c, out, t, { f: 2400, Q: 3, d: .015, v: .07 }); };
  S.ui_ok = (c, out, t) => { pluck(c, out, t, 69, .2); return pluck(c, out, t + .09, 76, .18); };
  S.ui_back = (c, out, t) => { pluck(c, out, t, 74, .17); return pluck(c, out, t + .08, 67, .17); };
  S.boss_roar = (c, out, t) => { const L = 2.6, x = c.createOscillator(), x2 = c.createOscillator(), g = G(c), b1 = flt(c, 'bandpass', 420, 3), b2 = flt(c, 'bandpass', 900, 4), mix = G(c, 1), am = c.createOscillator(), ag = G(c, .3);
    x.type = 'sawtooth'; x2.type = 'sawtooth'; x.frequency.setValueAtTime(70, t); x.frequency.linearRampToValueAtTime(58, t + L); x2.frequency.setValueAtTime(71.5, t); x2.frequency.linearRampToValueAtTime(56, t + L); am.frequency.value = 23;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .35); g.gain.setValueAtTime(.7, t + 1.4); g.gain.linearRampToValueAtTime(0, t + L);
    chain(x, mix); x2.connect(mix); mix.connect(b1); mix.connect(b2); b1.connect(g); b2.connect(g); g.connect(out); chain(am, ag, mix.gain);
    for (const n of [x, x2, am]) { n.start(t); n.stop(t + L + .05); } burst(c, out, t, { type: 'lowpass', f: 300, a: .3, d: 2, v: .5, kind: 'b' }); return t + L; };
  S.kite_open = (c, out, t) => { let end = t; for (let i = 0; i < 4; i++) end = burst(c, out, t + i * .06, { f: 1200 + i * 200, Q: 1, d: .05, v: .25 - i * .04 }); return Math.max(end, S.whoosh(c, out, t + .1, {})); };
  S.cast = (c, out, t) => S.whoosh(c, out, t, { rate: R(1.1, 1.3) });
  // refused move: two dull low wood knocks, falling
  S.denied = (c, out, t) => { tone(c, out, t, { f: 240, f2: 200, d: .07, v: .16, type: 'triangle' }); burst(c, out, t, { f: 700, Q: 4, d: .03, v: .1 }); return tone(c, out, t + .09, { f: 180, f2: 150, d: .1, v: .14, type: 'triangle' }); };
  // shrine lantern lit (quest step): kane strike + rising koto figure; victory = full in-scale cascade + low bell
  S.quest = (c, out, t) => { kane(c, out, t, .09); let e = t; [0, 2, 3, 4].forEach((d, i) => { e = Math.max(e, pluck(c, out, t + .12 + i * .13, deg2m(69, SCALES.yo, d), .3 - i * .03, { pan: -.3 + i * .2 })); }); return e; };
  S.victory = (c, out, t) => { S.bell(c, out, t, { size: 1.4 }); let e = t; for (let i = 0; i < 9; i++) e = Math.max(e, pluck(c, out, t + .3 + i * .11, deg2m(62, SCALES.yo, 9 - i), .3, { pan: (i % 3 - 1) * .4 })); flute(c, out, t + 1.4, 74, 2.2, .1, { from: 72, swell: true }); return Math.max(e, t + 3.8); };
  // arriving in a named place: a soft two-note flute call over a low string
  S.place = (c, out, t) => { pluck(c, out, t, 50, .24); flute(c, out, t + .15, 69, .5, .07, { from: 67 }); return flute(c, out, t + .7, 74, 1.3, .07, { swell: true }); };
  // raiders arrive: fast taiko alarm; heal: soft rising shimmer; blocked: dull clang
  S.raid = (c, out, t) => { let e = t; for (let i = 0; i < 7; i++) e = Math.max(e, taiko(c, out, t + i * .16 * (1 - i * .05), i === 6 ? .32 : .2, i === 6 ? 1.4 : 1)); return e + .9; };
  S.heal = (c, out, t) => { let e = t; for (let i = 0; i < 4; i++) e = Math.max(e, tone(c, out, t + i * .06, { f: 880 * Math.pow(2, PENTA[i] / 12), a: .03, d: .5, v: .05, type: 'triangle' })); return e; };
  S.blocked = (c, out, t) => { burst(c, out, t, { f: 1800, Q: 2, a: .003, d: .06, v: .2 }); return partials(c, out, t, R(520, 600), [[1, .1, .4], [2.7, .05, .25]], { a: .003 }); };
  S.mode = (c, out, t) => { kane(c, out, t, .05); return pluck(c, out, t + .05, 62, .2); };
  S.hiss = (c, out, t, o) => { const s = sz(o); return burst(c, out, t, { type: 'highpass', f: 3000, f2: 5000, a: .08, d: 1.1 * s, v: .25 }); };

  /* ---------- Karplus-Strong koto, cached per pitch ---------- */
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  const ksBuf = (c, m) => { const C = cache(c), k = C.ks || (C.ks = {}); if (k[m]) return k[m];
    const sr = c.sampleRate, f = mf(m), len = Math.floor(sr * 2.6), b = c.createBuffer(1, len, sr), D = b.getChannelData(0), N = Math.max(2, sr / f - .5), Ni = Math.floor(N), fr = N - Ni;
    const decay = Math.pow(.001, 1 / (f * (m > 76 ? 1.3 : 2.2))), buf = new Float32Array(Ni + 2); let lp = 0;
    for (let i = 0; i < Ni + 2; i++) { lp += .55 * ((rnd() * 2 - 1) - lp); buf[i] = lp; }              // plucked near the bridge: slightly dark
    let p = 0, prev = 0; for (let i = 0; i < len; i++) { const a = buf[p], bb = buf[(p + 1) % (Ni + 1)], y = a * (1 - fr) + bb * fr; const out = decay * (y + prev) * .5; prev = y; buf[p] = out; D[i] = out; p = (p + 1) % (Ni + 1); }
    let mx = 0; for (let i = 0; i < 2000; i++) mx = Math.max(mx, Math.abs(D[i])); const sc = .8 / (mx || 1); for (let i = 0; i < len; i++) D[i] *= sc;
    for (let i = 0; i < 240; i++) D[i] *= Math.sin(i / 240 * Math.PI / 2); for (let i = 0; i < 600; i++) D[len - 1 - i] *= i / 600;
    return k[m] = b; };
  function pluck(c, out, t, m, v = .5, o = {}) { const s = c.createBufferSource(), g = G(c); s.buffer = ksBuf(c, Math.round(m));
    if (o.bend) { s.playbackRate.setValueAtTime(1, t); s.playbackRate.setValueAtTime(1, t + o.bend[0]); s.playbackRate.linearRampToValueAtTime(Math.pow(2, o.bend[1] / 12), t + o.bend[0] + .12); }
    g.gain.value = v; let n = chain(s, g); if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; n = chain(n, p); } n.connect(out); s.start(t); s.stop(t + 2.6); return t + 2.5; }
  // bamboo flute: sine body + soft overtone, breath noise at the pitch, chiff at the start, delayed vibrato, slide in from below
  const flute = (c, out, t, m, dur, v = .2, o = {}) => { const f = mf(m), x = c.createOscillator(), x2 = c.createOscillator(), g = G(c), g2 = G(c, .16), vib = c.createOscillator(), vg = G(c, 0), lp = flt(c, 'lowpass', f * 4, .5);
    const from = o.from !== undefined ? mf(o.from) : f * .97; x.frequency.setValueAtTime(from, t); x.frequency.exponentialRampToValueAtTime(f, t + (o.from !== undefined ? .14 : .07)); x2.type = 'triangle';
    x2.frequency.setValueAtTime(from * 2, t); x2.frequency.exponentialRampToValueAtTime(f * 2, t + .1); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(0, t + Math.min(.4, dur * .4)); vg.gain.linearRampToValueAtTime(f * .012, t + dur);
    chain(vib, vg, x.frequency); const a = Math.min(.12, dur * .3), rel = Math.min(.25, dur * .4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.linearRampToValueAtTime(v * (o.swell ? 1.15 : .85), t + Math.max(a, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
    chain(x, lp, g, out); chain(x2, g2, lp);
    const n = nz(c, t, dur, 'w'), nb = flt(c, 'bandpass', f, 6), ng = G(c); ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(v * .9, t + a); ng.gain.linearRampToValueAtTime(v * .5, t + dur - rel); ng.gain.linearRampToValueAtTime(0, t + dur); chain(n, nb, ng, out);
    burst(c, out, t, { f: f * 3, Q: 1.5, a: .01, d: .07, v: v * .5 });
    for (const q of [x, x2, vib]) { q.start(t); q.stop(t + dur + .05); } return t + dur; };
  const taiko = (c, out, t, v = .6, big = 1) => { tone(c, out, t, { f: 120 / big, f2: 52 / big, fd: .18, d: .55 * big, v }); burst(c, out, t, { type: 'lowpass', f: 320, d: .2, v: v * .6, kind: 'p' }); return burst(c, out, t, { f: 1100, Q: 1, d: .03, v: v * .25 }); };
  const shime = (c, out, t, v = .25) => { tone(c, out, t, { f: 420, f2: 330, d: .09, v }); return burst(c, out, t, { f: 2500, Q: 1.5, d: .03, v: v * .6 }); };
  const kane = (c, out, t, v = .1) => partials(c, out, t, 1300, [[1, .6, .6], [2.4, .3, .3], [4.1, .2, .15]], { v });
  const drone = (c, out, t, m, dur, v = .08, dark = 500) => { const lp = flt(c, 'lowpass', dark, .6), g = G(c); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(3, dur * .3)); g.gain.setValueAtTime(v, t + dur - Math.min(3, dur * .3)); g.gain.linearRampToValueAtTime(0, t + dur);
    const br = c.createOscillator(), bg = G(c, dark * .3); br.frequency.value = .07; chain(br, bg, lp.frequency); br.start(t); br.stop(t + dur + .05);
    for (const [mm, dt, ty, vv] of [[m, -4, 'sawtooth', .5], [m, 5, 'sawtooth', .5], [m + 7, 2, 'triangle', .6], [m - 12, 0, 'sine', 1]]) { const x = c.createOscillator(), xg = G(c, vv); x.type = ty; x.frequency.value = mf(mm); x.detune.value = dt; chain(x, xg, lp); x.start(t); x.stop(t + dur + .05); }
    chain(lp, g, out); return t + dur; };

  /* ---------- the score: original generative phrases in Japanese pentatonic modes ---------- */
  const SCALES = { in: [0, 1, 5, 7, 8], yo: [0, 2, 5, 7, 9], hira: [0, 2, 3, 7, 8] };
  const MOODS = {
    title: { scale: 'in', root: 62, bpm: 64, koto: 'arp', flute: .9, drum: 'phrase', drone: .055 },
    town: { scale: 'yo', root: 64, bpm: 84, koto: 'walk', flute: .7, drum: 'town', drone: 0 },
    wild: { scale: 'in', root: 60, bpm: 58, koto: 'sparse', flute: .8, drum: null, drone: .05 },
    night: { scale: 'in', root: 57, bpm: 50, koto: 'sparse', flute: .45, drum: null, drone: .06 },
    fight: { scale: 'hira', root: 62, bpm: 112, koto: 'drive', flute: .6, drum: 'fight', drone: .045 },
    boss: { scale: 'in', root: 57, bpm: 120, koto: 'drive', flute: .7, drum: 'boss', drone: .07 }
  };
  const RHY = { calm: [[2, 1, 1], [1.5, .5, 2], [3, 1], [1, 1, 2], [2, 2], [1, .5, .5, 2]], lively: [[1, .5, .5, 1, 1], [.5, .5, 1, 2], [1.5, .5, 1, 1], [1, 1, .5, .5, 1], [.5, .5, .5, .5, 2]] };
  const deg2m = (root, sc, d) => root + 12 * Math.floor(d / 5) + sc[((d % 5) + 5) % 5];
  // one phrase of melody: bars of rhythm cells walking (mostly by step) towards a cadence degree
  const phrase = (rng, start, end, bars, cells, hi) => { const notes = []; let d = start;
    for (let b = 0; b < bars; b++) { const last = b === bars - 1, cell = last ? rng.pick([[1, 3], [2, 2], [1, 1, 2], [.5, .5, 3]]) : rng.pick(cells); let beat = 0;
      cell.forEach((len, i) => { if (last && i === cell.length - 1) d = end; else if (!(b === 0 && i === 0)) { const toward = Math.sign(end - d) * (last ? 1 : .35), step = rng() < .18 ? 2 : 1; d += Math.round((rng() * 2 - 1 + toward)) * step || (rng() < .5 ? 1 : -1); d = clamp(d, hi - 5, hi + 4); }
        notes.push({ b: b * 4 + beat, d, len, rest: !last && i === cell.length - 1 && cell.length > 2 && rng() < .3 }); beat += len; }); }
    return notes; };
  const makePiece = (mood, seed) => { const M = MOODS[mood], rng = K.rng(seed), cells = M.bpm > 90 ? RHY.lively : RHY.calm, hi = mood === 'night' || mood === 'wild' ? 7 : 8;
    const A1 = phrase(rng, hi, hi + 3, 4, cells, hi), B = phrase(rng, hi + 3, hi + 3, 4, cells, hi + 2), A2 = A1.slice(0, -2).concat(phrase(rng, A1[A1.length - 3].d, hi, 1, cells, hi).map(n => ({ ...n, b: n.b + 12 })));
    // harmony roots per bar (scale degrees): home, lean away, back home
    const H = { A: [0, 0, 3, 0], A2: [0, 2, 3, 0], B: [2, 3, 2, 3] };
    const calm = M.bpm < 90, sections = [{ mel: A1, h: H.A, fl: true, soft: calm && rng() < .5, lvl: calm ? .72 : .9 }, { mel: A1, h: H.A, fl: rng() < .5, orn: true, lvl: .85 }, { mel: B, h: H.B, fl: true, lvl: 1 }, { mel: A2, h: H.A2, fl: true, lvl: .9 }];
    if (calm) sections.push({ mel: [], h: [0, 0], fl: false, quiet: true, bars: 2, lvl: .6 });          // a breath: drone and one low string, then silence
    return { mood, M, rng, sections, cells }; };
  // schedule one bar of the piece at time t (beat length bt)
  const playBar = (c, out, P, sec, bar, t) => { const M = P.M, sc = SCALES[M.scale], bt = 60 / M.bpm, root = M.root, S2 = P.sections[sec], hr = S2.h[bar], r = P.rng;
    const km = d => deg2m(root - 12, sc, d);
    if (S2.quiet) { if (bar === 0) { pluck(c, out, t, km(0) - 12, .26, { pan: -.1 }); if (M.drone) drone(c, out, t, root - 24, 8 * bt, M.drone * .7, 320); else { kane(c, out, t + 2 * bt, .05); flute(c, out, t + bt, root + 12, 5 * bt, .05, { swell: true }); } } else { pluck(c, out, t + bt, km(4), .16, { pan: .3 }); pluck(c, out, t + 2.5 * bt, km(2), .12, { pan: -.3 }); } return t + 4 * bt; }
    if (S2.soft && bar % 2 === 1) { pluck(c, out, t, km(hr), .26, { pan: -.15 }); pluck(c, out, t + 2 * bt, km(hr + 2), .2, { pan: .2 }); }
    else {
    // koto
    if (M.koto === 'arp') [[0, 0], [1.5, 3], [2, 5], [3, 3 + (bar % 2)]].forEach(([b, d], i) => pluck(c, out, t + b * bt, km(hr + d), .38 - i * .04, { pan: -.25 + i * .15 }));
    else if (M.koto === 'walk') for (let i = 0; i < 8; i++) { if (i === 3 || (i === 7 && bar % 2)) continue; const d = hr + [0, 3, 5, 3, 7, 5, 3, 1][i]; pluck(c, out, t + i * .5 * bt, km(d), i % 2 ? .22 : .32, { pan: i % 2 ? .2 : -.2 }); }
    else if (M.koto === 'sparse') { pluck(c, out, t, km(hr), .34, { pan: -.2 }); if (bar % 2 === 0) pluck(c, out, t + 2.5 * bt, km(hr + 4), .24, { pan: .25, bend: r() < .4 ? [.25, 2] : null }); else pluck(c, out, t + 2 * bt, km(hr + 3), .24, { pan: .2 }); }
    else if (M.koto === 'drive') for (let i = 0; i < 8; i++) { const d = hr + [0, 0, 3, 0, 5, 3, 0, 4][i]; pluck(c, out, t + i * .5 * bt, km(d) - (i % 4 === 0 ? 12 : 0), i % 4 === 0 ? .34 : .2, { pan: (i % 2 ? .3 : -.3) }); }
    }
    // flute melody: the section's phrase, notes falling in this bar
    if (S2.fl && M.flute) for (const n of S2.mel) if (n.b >= bar * 4 && n.b < bar * 4 + 4 && !n.rest) { const tt = t + (n.b - bar * 4) * bt, dur = n.len * bt * .94, m = deg2m(root, sc, n.d) + (M.bpm > 100 ? 0 : 0);
      flute(c, out, tt, m, dur, .11 * M.flute, { from: S2.orn && n.len >= 2 ? m - 2 : undefined, swell: n.len >= 2 }); }
    // drums
    const dr = M.drum;
    if (dr === 'phrase' && bar === 0) taiko(c, out, t, .35, 1.3);
    if (dr === 'town') { if (bar % 2 === 1) { shime(c, out, t + bt, .12); shime(c, out, t + 3 * bt, .12); } if (bar === 3) kane(c, out, t + 3.5 * bt, .08); }
    if (dr === 'fight') { [0, 1.5, 2, 3].forEach((b, i) => taiko(c, out, t + b * bt, i === 0 ? .5 : .32)); for (let i = 0; i < 8; i++) if (i % 2) shime(c, out, t + i * .5 * bt, .1); }
    if (dr === 'boss') { [0, .75, 1.5, 2, 2.5, 3, 3.5].forEach((b, i) => taiko(c, out, t + b * bt, i === 0 ? .6 : .3, i === 0 ? 1.5 : 1)); if (bar === 3) taiko(c, out, t + 3.75 * bt, .45); }
    // drone over each section
    if (bar === 0 && M.drone) drone(c, out, t, root - 12 + sc[hr % 5], 16 * bt + .3, M.drone, mood2dark(P.mood));
    return t + 4 * bt; };
  const mood2dark = m => ({ boss: 380, fight: 600, night: 380, title: 520, wild: 480 })[m] || 500;
  // the music clock (live) or a whole render (offline)
  const Mus = { P: null, sec: 0, bar: 0, next: 0, mood: null, want: 'title', seed: 1, forced: null, forcedT: 0 };
  // each piece plays into its own gain: a mood change waits for a bar line (calm moods for a section line), the old piece fades over
  // about one bar while the new one swells in, so moods cross-fade instead of cutting
  const newPiece = (c, out, fadeIn) => { Mus.mood = Mus.want; Mus.P = makePiece(Mus.mood, Mus.seed++); Mus.sec = Mus.bar = 0;
    const g = Mus.P.bus = G(c, fadeIn ? .3 : 1); g.connect(out); if (fadeIn) g.gain.setTargetAtTime(Mus.P.sections[0].lvl || 1, Mus.next, 60 / Mus.P.M.bpm * .5); };
  const dropPiece = (c, t) => { const P = Mus.P; if (!P || !P.bus) return; const bt = 60 / P.M.bpm; P.bus.gain.cancelScheduledValues(t); P.bus.gain.setValueAtTime(P.bus.gain.value, t);
    P.bus.gain.setTargetAtTime(0, t, bt * 1.1); const b = P.bus; if (c === ctx) setTimeout(() => { try { b.disconnect(); } catch (e) {} }, (t - c.currentTime + bt * 8 + 1) * 1000); };
  const musStep = (c, out, horizon) => { while (Mus.next < horizon) {
      if (!Mus.P) newPiece(c, out, false);
      if (Mus.bar === 0 && Mus.sec > 0) Mus.P.bus.gain.setTargetAtTime(Mus.P.sections[Mus.sec].lvl || 1, Mus.next - .1, .6);     // the arc of the piece
      Mus.next = playBar(c, Mus.P.bus, Mus.P, Mus.sec, Mus.bar, Mus.next);
      const S2 = Mus.P.sections[Mus.sec];
      if (++Mus.bar >= (S2.bars || 4)) { Mus.bar = 0; if (++Mus.sec >= Mus.P.sections.length) { Mus.sec = 0; if (Mus.want === Mus.mood) { dropPiece(c, Mus.next + .6); newPiece(c, out, false); } } }
      const urgent = Mus.want === 'fight' || Mus.want === 'boss' || Mus.mood === 'fight' || Mus.mood === 'boss';
      if (Mus.want !== Mus.mood && (urgent || Mus.bar === 0)) { dropPiece(c, Mus.next); newPiece(c, out, true); }
    } };

  /* ---------- JS-built loops (beds and long effects) ---------- */
  const bq = (type, f, Q, sr) => { const w = 2 * Math.PI * f / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * Q); let b0, b1, b2; const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; } else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
    const B0 = b0 / a0, B1 = b1 / a0, B2 = b2 / a0, A1 = a1 / a0, A2 = a2 / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = B0 * x + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const BEDS = {
    wind: (D, sr) => { let br = 0; const f = bq('bp', 700, 6, sr); for (let i = 0; i < D.length; i++) { const t = i / sr; br = (br + .02 * (rnd() * 2 - 1)) / 1.02; const sw = .55 + .45 * Math.sin(t * .7) * Math.sin(t * .23 + 1); D[i] = br * 3 * sw + f(rnd() * 2 - 1) * .04 * sw * sw; } },
    fire_loop: (D, sr) => { let br = 0; const h = bq('hp', 1800, .7, sr); let crack = 0; for (let i = 0; i < D.length; i++) { br = (br + .03 * (rnd() * 2 - 1)) / 1.03; if (rnd() < 22 / sr) crack = R(.3, 1); crack *= .996; D[i] = br * 2.6 + h((rnd() * 2 - 1) * crack) * .9; } },
    water_loop: (D, sr) => { const f = bq('bp', 900, .8, sr); let bub = 0, ph = 0, fr = 0; for (let i = 0; i < D.length; i++) { if (rnd() < 14 / sr) { bub = .3; fr = R(400, 900); } fr *= 1.00003; ph += fr / sr; bub *= .9993; D[i] = f(rnd() * 2 - 1) * .5 + Math.sin(ph * 6.283) * bub * .3; } },
    river: (D, sr) => { const f = bq('bp', 600, .6, sr), f2 = bq('bp', 2200, 1, sr); let bub = 0, ph = 0, fr = 0; for (let i = 0; i < D.length; i++) { const t = i / sr; if (rnd() < 8 / sr) { bub = .25; fr = R(300, 700); } fr *= 1.00004; ph += fr / sr; bub *= .9992; const n = rnd() * 2 - 1; D[i] = f(n) * (.5 + .1 * Math.sin(t * 1.3)) + f2(n) * .08 + Math.sin(ph * 6.283) * bub * .2; } },
    waterfall: (D, sr) => { const l = bq('lp', 2200, .5, sr), h = bq('hp', 120, .7, sr); for (let i = 0; i < D.length; i++) D[i] = h(l(rnd() * 2 - 1)) * .7; },
    lava: (D, sr) => { let br = 0, bub = 0, ph = 0, fr = 0; for (let i = 0; i < D.length; i++) { br = (br + .01 * (rnd() * 2 - 1)) / 1.01; if (rnd() < 2 / sr) { bub = .5; fr = R(60, 140); } fr *= 1.00006; ph += fr / sr; bub *= .9997; D[i] = br * 4 + Math.sin(ph * 6.283) * bub * .4; } },
    harbour: (D, sr) => { const l = bq('lp', 700, .6, sr), L = D.length / sr; for (let i = 0; i < D.length; i++) { const t = i / sr, sw = Math.pow(.5 + .5 * Math.sin(t / L * 6.283 * 2 - 1.5), 2.5); D[i] = l(rnd() * 2 - 1) * (.15 + .9 * sw); } },
    crickets: (D, sr) => { D.fill(0); for (const [f, per, a, off] of [[4300, .62, .25, 0], [4650, .71, .18, .2], [3900, .55, .1, .4], [5100, .8, .08, .1]]) { for (let i = 0; i < D.length; i++) { const t = i / sr + off, ph = t % per, pulse = ph < .12 ? Math.pow(Math.sin(ph / .12 * Math.PI * 4), 2) * Math.sin(ph / .12 * Math.PI) : 0; D[i] += Math.sin(6.283 * f * t) * pulse * a; } } },
    birds: (D, sr) => { D.fill(0); let t = .2; while (t < D.length / sr - 1) { const kind = rnd(), n = kind < .5 ? 3 + Math.floor(rnd() * 4) : 1, f0 = R(2600, 4200), a = R(.08, .22);
        for (let k = 0; k < n; k++) { const s = Math.floor((t + k * .11) * sr), L = Math.floor((kind < .5 ? .07 : .35) * sr); let ph = 0; for (let i = 0; i < L && s + i < D.length; i++) { const u = i / L, f = kind < .5 ? f0 * (1 + .3 * u) : f0 * (1 + .25 * Math.sin(u * 18)) * (1 - .3 * u); ph += f / sr; D[s + i] += Math.sin(ph * 6.283) * Math.sin(u * Math.PI) * a; } }
        t += R(.7, 2.4); } },
    murmur: (D, sr) => { D.fill(0); for (let v = 0; v < 5; v++) { const f1 = bq('bp', R(400, 700), 3, sr), f2 = bq('bp', R(1100, 1800), 4, sr); let env = 0, tgt = 0, sw = 0; for (let i = 0; i < D.length; i++) { if (rnd() < 5 / sr) tgt = rnd() < .65 ? R(.3, 1) : 0; if (rnd() < .5 / sr) sw = 1 - sw; env += (tgt * (sw ? 1 : .3) - env) * .002; const n = rnd() * 2 - 1; D[i] += (f1(n) + f2(n) * .5) * env * .35; } }
      let t = .5; while (t < D.length / sr - .3) { const s = Math.floor(t * sr), f = bq('bp', R(900, 1400), 6, sr); for (let i = 0; i < sr * .05; i++) D[s + i] += f(rnd() * 2 - 1) * Math.exp(-i / (sr * .01)) * .25; t += R(.35, 1.6); } }
  };
  // forest: leaves rustling in slow swells, a far woodpecker now and then, a creaking trunk
  BEDS.forest = (D, sr) => { const f = bq('bp', 3200, .5, sr), l = bq('lp', 500, .6, sr); let sw = 0, tg = .4, br = 0;
    for (let i = 0; i < D.length; i++) { if (i % 2048 === 0) tg = rnd() < .1 ? R(.7, 1) : R(.15, .5); sw += (tg - sw) * 2e-5; br = (br + .02 * (rnd() * 2 - 1)) / 1.02; D[i] = f(rnd() * 2 - 1) * sw * .5 + l(br) * 2.2; }
    let t = R(.8, 2); const L = D.length / sr; while (t < L - 1.5) { const s0 = Math.floor(t * sr);
      if (rnd() < .6) { const n = 6 + Math.floor(rnd() * 8), per = R(.055, .075), fb = bq('bp', R(900, 1400), 5, sr); for (let k = 0; k < n; k++) { const s1 = s0 + Math.floor(k * per * sr), a = .5 * (1 - k / n * .6);
          for (let i = 0; i < sr * .02 && s1 + i < D.length; i++) D[s1 + i] += fb((rnd() * 2 - 1) * a * Math.exp(-i / (sr * .003))); } }
      else { const L2 = Math.floor(sr * R(.6, 1.1)), f0 = R(90, 160); let ph = 0; const fb = bq('bp', 700, 4, sr);
        for (let i = 0; i < L2 && s0 + i < D.length; i++) { const k = i / L2, e = Math.sin(Math.PI * k) * .12; ph += f0 * (1 + .3 * Math.sin(k * 9)) / sr; D[s0 + i] += fb((ph % 1 < .3 ? 1 : -.4) * e); } }
      t += R(2.5, 5); } };
  BEDS.wind_loop = BEDS.wind;
  const bedBuf = (c, name) => { const C = cache(c), B = C.beds || (C.beds = {}); if (B[name]) return B[name]; const sr = c.sampleRate, L = Math.floor(sr * (name === 'birds' ? 11 : name === 'murmur' || name === 'forest' ? 9 : 6)), F = Math.floor(sr * .5), tmp = new Float32Array(L + F);
    BEDS[name](tmp, sr); for (let i = 0; i < F; i++) { const k = i / F; tmp[i] = tmp[i] * k + tmp[L + i] * (1 - k); }                    // crossfade the tail into the head: seamless loop
    let pk = 0, rms = 0; for (let i = 0; i < L; i++) { pk = Math.max(pk, Math.abs(tmp[i])); rms += tmp[i] * tmp[i]; } rms = Math.sqrt(rms / L); const sc = Math.min(.25 / (rms || 1), .9 / (pk || 1));
    const b = c.createBuffer(1, L, sr), D = b.getChannelData(0); for (let i = 0; i < L; i++) D[i] = tmp[i] * sc; return B[name] = b; };
  const BED_LEVEL = { wind: .2, wind_loop: .45, fire_loop: .4, water_loop: .4, river: .28, waterfall: .4, lava: .45, harbour: .4, crickets: .1, birds: .16, murmur: .22, forest: .2 };
  const ALIAS = { fire: 'fire_loop', water: 'water_loop', wind: 'wind_loop', fire_start: 'fire_burst', step_wood: 'step_wood', step_leaf: 'step_grass', step_cloth: 'step_grass', step_glass: 'step_stone', step_metal: 'step_stone',
    rumble: 'quake', roar: 'boss_roar', whip: 'slice', suck: 'whoosh', spit: 'water_burst', impact: 'thud', crash: 'break_stone', burst: 'thud', toll_big: 'bell', break_water: 'water_burst', break_earthy: 'break_earth', lightning: 'thunder', toll: 'bell', pot: 'jar', unlock: 'gold_chime', respawn: 'rebuild', boom: 'thud', explode: 'fire_burst', shatter: 'break_glass' };

  /* ---------- the mixer ---------- */
  const mixer = c => { const out = G(c, .8), comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = .003; comp.release.value = .25;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .1;
    const sfx = G(c, vol.sfx), mus = G(c, vol.music * .6), amb = G(c, vol.amb); sfx.connect(comp); mus.connect(comp); amb.connect(comp); const lp = flt(c, 'lowpass', 20000, .5); chain(comp, lp, out, lim, c.destination); return { c, out, sfx, mus, amb, lp }; };
  const voices = [];
  const listener = () => K.cam || { p: [0, 0, 0], yaw: 0 };
  // distance gain, pan and air absorption for a world position; ref = metres at full level
  const spatial = (at, ref = 10) => { if (!at) return { g: 1, pan: 0, lp: 20000, d: 0 }; const L = listener(), dx = at[0] - L.p[0], dy = at[1] - L.p[1], dz = at[2] - L.p[2], d = Math.hypot(dx, dy, dz) || .001;
    const rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw), pan = clamp((dx * rx + dz * rz) / Math.max(d, 1), -1, 1) * clamp(d / 4, 0, 1) * .85;
    return { g: 1 / (1 + Math.pow(Math.max(0, d - ref * .3) / ref, 1.3)), pan, lp: clamp(20000 * Math.exp(-d / 90), 600, 20000), d }; };
  const REF = { collapse: 60, thunder: 300, bell: 70, quake: 80, boss_roar: 120, fire_burst: 20, water_burst: 20, gust: 25, break_stone: 18, break_wood: 16, resonance: 30 };

  A.play = (name, o = {}) => {
    if (!on || !live || !name) return; name = ALIAS[name] || name; const f = S[name]; if (!f) return; const c = live.c, t = c.currentTime + .01;
    const sp = spatial(o.at, REF[name] || 12), v = (o.vol ?? 1) * sp.g * R(.88, 1.04); if (v < .012) return;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < t) voices.splice(i, 1);
    if (voices.length >= 24) { voices.sort((a, b) => a.v - b.v); const q = voices.shift(); if (q.v > v) { voices.push(q); return; } try { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .02); setTimeout(() => { try { q.g.disconnect(); } catch (e) {} }, 200); } catch (e) {} }
    const g = G(c, v); let n = g; if (sp.lp < 19000) { const lp = flt(c, 'lowpass', sp.lp, .5); n = chain(g, lp); } if (c.createStereoPanner && sp.pan) { const p = c.createStereoPanner(); p.pan.value = sp.pan; n = chain(n, p); } n.connect(live.sfx);
    let size = o.size; if (size === undefined && o.n) size = clamp(.4 + Math.log10(o.n + 1) * .45, .3, 2.2);
    let end; try { end = f(c, g, t, { size: (size ?? 1) * R(.92, 1.08), rate: (o.rate || 1) * R(.96, 1.04) }); } catch (e) { K.err && K.err('audio ' + name, e); return; }
    const vo = { g, v, end: end + .1 }; voices.push(vo); setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (end - t + .5) * 1000);
  };
  const loops = new Map();
  A.loop = (id, name, o = {}) => { if (!live) return; name = ALIAS[name] || name; if (!BEDS[name]) return; const c = live.c; let L = loops.get(id);
    if (!L) { const s = c.createBufferSource(); s.buffer = bedBuf(c, name); s.loop = true; const g = G(c, 0), lp = flt(c, 'lowpass', 20000, .5); let n = chain(s, g, lp); let p = null; if (c.createStereoPanner) { p = c.createStereoPanner(); n = chain(n, p); }
      n.connect(o.bus === 'amb' ? live.amb : live.sfx); s.start(c.currentTime, rnd() * 3); L = { s, g, lp, p, name }; loops.set(id, L); }
    const sp = spatial(o.at, o.ref || 14), t = c.currentTime, v = on ? (o.vol ?? 1) * sp.g * (BED_LEVEL[name] || .4) : 0;
    L.g.gain.setTargetAtTime(v, t, o.fade || .25); L.lp.frequency.setTargetAtTime(sp.lp, t, .2); if (L.p) L.p.pan.setTargetAtTime(sp.pan, t, .1); L.last = t; };
  A.stopLoop = id => { const L = loops.get(id); if (!L || !live) return; const t = live.c.currentTime; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, .2); try { L.s.stop(t + 1.2); } catch (e) {} loops.delete(id); };
  A.music = mood => { if (mood === 'auto' || !mood) { Mus.forced = null; return; } if (!MOODS[mood]) return; Mus.forced = mood; Mus.forcedT = 40; Mus.want = mood; };
  A.setVol = o => { Object.assign(vol, o); if (live) { const t = live.c.currentTime; live.sfx.gain.setTargetAtTime(vol.sfx, t, .05); live.mus.gain.setTargetAtTime(vol.music * .6 * duckK, t, .05); live.amb.gain.setTargetAtTime(vol.amb, t, .05); } };
  A.vol = vol;
  A.setOn = b => { on = !!b; if (live) { const t = live.c.currentTime; live.out.gain.setTargetAtTime(on ? .8 : 0, t, .05); if (on && ctx.state === 'suspended') ctx.resume().catch(() => {}); } };
  A.isOn = () => on && !!live;
  A.init = () => {
    if (K.flags && K.flags.silent) { on = false; return; }
    if (live) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    if (!AC) return; try { ctx = new AC({ latencyHint: 'interactive' }); live = mixer(ctx); } catch (e) { ctx = live = null; K.err && K.err('audio ctx', e); return; }
    Mus.next = ctx.currentTime + .3; if (!on) live.out.gain.value = 0;
    try { ctx.resume && ctx.resume().catch(() => {}); } catch (e) {}
    // back from a hidden tab: wake the context and restart the music clock from now (no burst of late notes)
    try { document.addEventListener('visibilitychange', () => { if (!live) return; if (document.hidden) { hiddenAt = ctx.currentTime; return; }
      if (ctx.state !== 'running' && on) ctx.resume().catch(() => {}); Mus.next = Math.max(Mus.next, ctx.currentTime + .15); }); } catch (e) {}
    wire(); };
  // events from the other systems (once)
  let wired = false; const wire = () => { if (wired) return; wired = true;
    K.on('break', d => { if (d && !d.quiet && d.snd) A.play(d.snd.startsWith('break_') ? d.snd : 'break_' + d.snd, { at: d.at, n: d.n }); });
    K.on('collapse', d => d && A.play('collapse', { at: d.at, n: d.n, size: d.n ? clamp(Math.log10(d.n + 1) / 2, .5, 2) : 1 }));
    K.on('hurt', d => { if (!d) return; const me = K.game && d.a === K.game.player; A.play('hurt', { at: me ? null : d.at || (d.a && d.a.p), vol: me ? .9 : .7 }); if (me || (d.by && d.by === K.game.player)) heat = 18; });
    K.on('kill', d => d && A.play('kill', { at: d.a && d.a.p }));
    const me = a => K.game && a && a === K.game.player;
    K.on('denied', d => { if (deniedT > 0) return; deniedT = .25; A.play('denied', { vol: .8 }); });
    K.on('blocked', d => d && A.play('blocked', { at: d.at || (d.a && d.a.p) }));
    K.on('heal', d => d && me(d.a) && A.play('heal', { vol: clamp((d.amount || 5) / 20, .4, 1) }));
    K.on('place', d => { if (d && d.id !== lastPlace) { lastPlace = d.id; A.play('place', { vol: .9 }); } });
    K.on('mode', d => { if (!d) return; if (d.to === 'pause' || d.to === 'map') duck(.35, .3); else if (d.from === 'pause' || d.from === 'map') duck(1, .3); if (d.to === 'play' && d.from === 'select') A.play('mode', { vol: .8 }); });
    K.on('quest', d => { if (!d) return; if (d.victory) { A.play('victory'); A.music('title'); Mus.forcedT = 30; } else if (d.lit !== undefined) A.play('quest'); });
    K.on('raid', d => { A.play('raid', { at: d && d.at, vol: 1 }); heat = Math.max(heat, 20); });
    K.on('boss', d => { if (!d) return; if (d.show && !bossOn) { bossOn = true; A.play('boss_roar', { vol: .7 }); } if (d.hp === 0 || d.show === false) bossOn = false; });
    K.on('respawn', () => A.play('rebuild', { vol: .6 }));
    K.on('unlock', () => A.play('gold_chime'));
    K.on('blind', d => muffle(clamp((d && d.t) || 2, .5, 4), 900));
    // silence (bell power): everything goes under a low-pass and the music ducks for its length, then opens up again
    K.on('silence', d => muffle(clamp((d && d.t) || 4, .5, 20), 260));
    K.on('cast', d => { if (d && K.game && d.a === K.game.player) { heat = Math.max(heat, 6); A.play('cast', { vol: .3 }); } });
  };

  /* ---------- ambience, footsteps, mood: called every frame ---------- */
  let heat = 0, stepAcc = 0, wasGround = true, lastVy = 0, deniedT = 0, lastPlace = null, bossOn = false, hiddenAt = 0, forestT = 0, forestV = 0;
  const muffle = (secs, f) => { if (!live) return; const p = live.lp.frequency, t = live.c.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(Math.max(40, p.value), t);
    p.exponentialRampToValueAtTime(f, t + .25); p.setValueAtTime(f, t + secs); p.exponentialRampToValueAtTime(20000, t + secs + 1.2);
    const m = live.mus.gain; m.cancelScheduledValues(t); m.setValueAtTime(m.value, t); m.linearRampToValueAtTime(vol.music * .6 * .35, t + .3); m.setValueAtTime(vol.music * .6 * .35, t + secs); m.linearRampToValueAtTime(vol.music * .6, t + secs + 1.5); };
  let duckK = 1; const duck = (k, tc) => { duckK = k; if (live) live.mus.gain.setTargetAtTime(vol.music * .6 * k, live.c.currentTime, tc); };
  const dist2 = (p, x, z) => Math.hypot(p[0] - x, p[2] - z);
  const bedTargets = (p, h) => { const T = {}, day = h > 5.2 && h < 18.3, night = h > 19 || h < 4.6, S2 = K.SITES || {};
    T.wind = .55 + clamp((p[1] - 90) / 120, 0, 1) * .8; if (K.gfx && K.gfx.env && K.gfx.env.wind) T.wind *= .7 + Math.min(1, Math.hypot(...K.gfx.env.wind)) * .6;
    T.birds = day ? clamp(1 - Math.abs(h - 7.5) / 9, .2, 1) : 0; T.crickets = night ? 1 : h > 18.3 ? (h - 18.3) / .7 : 0;
    if (K.riverAt) { const r = K.riverAt(p[0], p[2]); T.river = clamp(1 - r.d / 45, 0, 1); }
    const town = ['hiwa', 'thatch', 'yumoto', 'harbor'].reduce((m, k) => S2[k] ? Math.max(m, clamp(1.2 - dist2(p, S2[k].x, S2[k].z) / S2[k].r, 0, 1)) : m, 0); T.murmur = town * (h > 6 && h < 22 ? 1 : .25);
    T.waterfall = clamp(1 - Math.hypot(p[0] + 110, p[2] + 662) / 160, 0, 1); if (T.waterfall > 0) T.river = Math.max(T.river || 0, T.waterfall * .4);
    if (K.forestD && (forestT -= 1) <= 0) { forestT = 20; try { forestV = clamp((K.forestD(p[0], p[2]) - .35) * 2.2, 0, 1) * clamp(1 - (p[1] - (K.groundY ? K.groundY(p[0], p[2]) : p[1])) / 60, 0, 1); } catch (e) { forestV = 0; } }
    T.forest = forestV * (1 - (T.murmur || 0)) * (night ? .55 : 1); if (T.forest > .2) T.birds = (T.birds || 0) * (1 + T.forest * .4);
    T.harbour = S2.harbor ? clamp(1.1 - dist2(p, 0, 900) / 180, 0, 1) : 0; T.lava = clamp(1 - Math.hypot(p[0] - 690, p[2] + 720) / 260, 0, 1);
    return T; };
  const autoMood = () => { const g = K.game || {}, h = g.time || 12; if (g.mode === 'title' || g.mode === 'select') return 'title';
    const boss = g.boss || (g.actors || []).find(a => a && a.boss && !a.dead); if (boss) return 'boss'; if (heat > 0) return 'fight';
    if (h > 19.5 || h < 4.5) return 'night'; const p = g.player && g.player.p; if (p && K.SITES) for (const k of ['hiwa', 'thatch', 'yumoto', 'harbor']) { const s = K.SITES[k]; if (s && dist2(p, s.x, s.z) < s.r * .8) return 'town'; }
    return 'wild'; };
  A.update = dt => {
    if (!live || !dt) return; const c = live.c, g = K.game || {}, cam = listener();
    heat = Math.max(0, heat - dt); deniedT -= dt; if (Mus.forced) { Mus.forcedT -= dt; if (Mus.forcedT <= 0) Mus.forced = null; }
    Mus.want = Mus.forced || autoMood(); if (on && vol.music > 0) { if (Mus.next < c.currentTime) Mus.next = c.currentTime + .1; musStep(c, live.mus, c.currentTime + .8); }
    // beds follow the listener (camera) and the hour
    const T = bedTargets(cam.p, g.time ?? 17);
    for (const k of ['wind', 'birds', 'crickets', 'river', 'murmur', 'waterfall', 'harbour', 'lava', 'forest']) { const v = (T[k] || 0); if (v > .01 || loops.has('amb-' + k)) A.loop('amb-' + k, k, { vol: v, bus: 'amb', fade: 1.2 }); }
    // footsteps and landings for the player
    const p = g.player; if (p && g.mode === 'play' && !p.dead) { const sp = Math.hypot(p.v ? p.v[0] : 0, p.v ? p.v[2] : 0);
      if (p.ground && sp > .8 && !p.fly) { stepAcc += dt * (sp > 11 ? 3.4 : sp > 6.5 ? 2.8 : 1.9); if (stepAcc >= 1) { stepAcc = 0; A.play(stepName(p), { at: p.p, vol: clamp(.35 + sp / 20, .35, .8) }); } } else stepAcc = .7;
      if (p.ground && !wasGround && lastVy < -6) A.play('land', { at: p.p, size: clamp(-lastVy / 14, .5, 2) });
      if (!p.ground && wasGround && p.v && p.v[1] > 3) A.play('jump', { at: p.p, vol: .6 });
      wasGround = !!p.ground; lastVy = p.v ? p.v[1] : 0;
      // rushing air when flying, gliding or falling fast; churning water when swimming or wading
      const v3 = p.v ? Math.hypot(p.v[0], p.v[1], p.v[2]) : 0, air = p.ground ? 0 : clamp(((p.glide || p.kiteT > 0 || p.fly) ? v3 - 4 : -(p.v ? p.v[1] : 0) - 9) / 16, 0, 1);
      if (air > .02 || loops.has('pl-wind')) A.loop('pl-wind', 'wind_loop', { vol: air * 1.4, fade: .3 });
      const wet = (p.water || 0) > .25 ? clamp(.25 + sp / 8, 0, .9) : 0; if (wet > .02 || loops.has('pl-water')) A.loop('pl-water', 'water_loop', { vol: wet, fade: .35 }); }
    else { if (loops.has('pl-wind')) A.loop('pl-wind', 'wind_loop', { vol: 0 }); if (loops.has('pl-water')) A.loop('pl-water', 'water_loop', { vol: 0 }); }
  };
  const stepName = p => { if (p.water > .05) return 'step_water'; let m = 0; try { m = K.world && K.world.get ? K.world.get(Math.floor(p.p[0] * 4), Math.floor(p.p[1] * 4) - 1, Math.floor(p.p[2] * 4)) : 0; } catch (e) {}
    const M = K.MATS && K.MATS[m], n = M && M.name || ''; if (/grass|moss|forest|leaf|rice/.test(n)) return 'step_grass'; const s = M && M.snd; return s === 'wood' ? 'step_wood' : s === 'stone' || s === 'metal' || s === 'glass' ? 'step_stone' : s === 'water' ? 'step_water' : 'step_earth'; };

  /* ---------- offline checks (tools): render into an OfflineAudioContext and measure ---------- */
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const measure = buf => { const L = buf.getChannelData(0), Rr = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, n = L.length, sr = buf.sampleRate; let pk = 0, ss = 0, first = -1, last = -1;
    for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); if (a > pk) pk = a; ss += (L[i] * L[i] + Rr[i] * Rr[i]) / 2; if (a > 1e-4) { if (first < 0) first = i; last = i; } }
    // biggest step between neighbouring samples near the start and the end of the sound (clicks)
    let j0 = 0, j1 = 0; if (first >= 0) { for (let i = Math.max(1, first); i < Math.min(n, first + sr * .003); i++) j0 = Math.max(j0, Math.abs(L[i] - L[i - 1])); for (let i = Math.max(1, last - sr * .02); i <= last; i++) j1 = Math.max(j1, Math.abs(L[i] - L[i - 1])); }
    // spectral centroid by zero crossings and a crude 3-band energy split
    let zc = 0, lo = 0, mid = 0, hi = 0, l1 = 0, h1 = 0, prev = 0; const al = 1 - Math.exp(-2 * Math.PI * 250 / sr), ah = 1 - Math.exp(-2 * Math.PI * 2500 / sr);
    for (let i = 0; i < n; i++) { const x = L[i]; if ((x >= 0) !== (prev >= 0) && Math.abs(x - prev) > 1e-4) zc++; prev = x; l1 += al * (x - l1); h1 += ah * (x - h1); lo += l1 * l1; mid += (h1 - l1) * (h1 - l1); hi += (x - h1) * (x - h1); }
    const tot = lo + mid + hi || 1, act = first >= 0 ? (last - first) / sr : 0, db = v => +(20 * Math.log10(v || 1e-9)).toFixed(1);
    return { peakDb: db(pk), rmsDb: db(Math.sqrt(ss / Math.max(1, last - first))), len: +act.toFixed(2), edgeStart: +j0.toFixed(4), edgeEnd: +j1.toFixed(4), endAbs: +Math.abs(L[n - 1]).toFixed(5), zcHz: Math.round(zc / 2 / (act || 1)), bands: [lo / tot, mid / tot, hi / tot].map(v => +v.toFixed(2)) }; };
  const envDb = buf => { const L = buf.getChannelData(0), sr = buf.sampleRate, out = []; for (let s0 = 0; s0 + sr <= L.length; s0 += sr) { let q = 0; for (let i = s0; i < s0 + sr; i++) q += L[i] * L[i]; out.push(Math.round(10 * Math.log10(q / sr + 1e-12))); } return out; };
  const offline = async (secs, fill, env) => { const c = new OAC(2, Math.ceil(44100 * secs), 44100), m = mixer(c); fill(c, m); const b = await c.startRendering(), r = measure(b); if (env) r.env = envDb(b); return r; };
  A.render = (name, o = {}, secs = 3) => offline(secs, (c, m) => { const g = G(c, o.vol ?? 1); g.connect(m.sfx); S[ALIAS[name] || name](c, g, .05, { size: o.size ?? 1, rate: o.rate || 1 }); });
  A.renderMusic = (mood, secs = 20, then) => offline(secs, (c, m) => { const save = { ...Mus }; Mus.P = null; Mus.sec = Mus.bar = 0; Mus.next = .1; Mus.want = mood; Mus.mood = null;
    if (then) { musStep(c, m.mus, secs / 2); Mus.want = then; } musStep(c, m.mus, secs - 1); Object.assign(Mus, save, { P: save.P }); }, true);
  A.renderAmb = (name, secs = 4) => offline(secs, (c, m) => { const s = c.createBufferSource(); s.buffer = bedBuf(c, name); s.loop = true; const g = G(c, BED_LEVEL[name] || .4); chain(s, g, m.amb); s.start(0); });
  A.renderMix = (secs = 8) => offline(secs, (c, m) => { Mus.P = null; Mus.sec = Mus.bar = 0; Mus.next = .1; Mus.want = 'town'; musStep(c, m.mus, secs - 1);
    for (const k of ['wind', 'birds', 'murmur']) { const s = c.createBufferSource(); s.buffer = bedBuf(c, k); s.loop = true; const g = G(c, BED_LEVEL[k] * .7); chain(s, g, m.amb); s.start(0); }
    for (let i = 0; i < 6; i++) { const g = G(c, 1); g.connect(m.sfx); S[pick(['break_wood', 'break_stone', 'step_wood', 'slice', 'fire_burst'])](c, g, .5 + i, { size: 1 }); } });
  // test hook: run the whole live path (events, beds, music clock) into an OfflineAudioContext that never reaches the speakers
  A.testLive = (secs = 20) => { if (!OAC) return 0; ctx = new OAC(2, Math.ceil(44100 * secs), 44100); live = mixer(ctx); on = true; Mus.next = .1; wire(); return 1; };
  A.testFinish = async () => { if (!live || !(live.c instanceof OAC)) return null; const b = await live.c.startRendering(), r = measure(b); r.env = envDb(b); r.voices = voices.length; r.loops = [...loops.keys()]; live = null; on = false; return r; };
  A.NAMES = Object.keys(S); A.BEDS = Object.keys(BEDS); A.MOODS = Object.keys(MOODS);
}
