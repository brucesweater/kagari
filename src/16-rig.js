'use strict';
/* KAGARI rig: figure builder, skinned rigid-part rig and procedural animation. DOM-free, deterministic.
   Figure space (cells of def.cell metres, 0.05): x = centre column 0 (character's LEFT is +x), y = 0 at the sole, z = 0 body centre, +z FRONT.
   Packed mesh coordinate = figure cell + 512. rig.bones[i] maps packed coordinates of bone i to world metres.
   World placement: feet at m.p, facing yaw: forward = [sin(yaw), 0, cos(yaw)] (yaw 0 faces +z).
   Euler conventions per bone [rx, ry, rz] (applied yaw, pitch, roll):
     limbs hanging down: rx < 0 swings forward/up, rx > 0 back; knee bend rx > 0; elbow bend rx < 0; foot toe-down rx > 0;
     spine/head rx > 0 bends forward/looks down; ry > 0 turns to the character's left; left arm out rz > 0, right arm out rz < 0. */
{
  const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'tool', 'back', 'c0', 'c1', 'c2', 'c3', 'c4', 'c5'];
  const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 10, 2, 4, 19, 2, 21, 0, 0];
  const BI = {}; BONES.forEach((n, i) => BI[n] = i);
  K.RIG_BONES = BONES; K.RIG_BI = BI;
  const NB = BONES.length, LEG = new Set([0, 11, 12, 13, 14, 15, 16]);

  /* ---------- figure builder: draw a character once, every cell tagged with the current bone ---------- */
  class Fig {
    constructor(W = 72, H = 100, D = 64, oy = 24) {
      this.v = new K.Vox(W, H, D); this.b = new K.Vox(W, H, D); this.ox = W >> 1; this.oy = oy; this.oz = D >> 1; this.cur = 0;
      this.J = {}; // joint positions (figure cells)
    }
    bone(n) { this.cur = typeof n === 'number' ? n : BI[n]; return this; }
    _w(m) { const c = this.cur + 1, ox = this.ox, oy = this.oy, oz = this.oz;
      if (typeof m === 'function') return [(a, b, z) => m(a - ox, b - oy, z - oz), (a, b, z) => { const r = m(a - ox, b - oy, z - oz); return r === undefined ? undefined : r ? c : 0; }];
      return [m, m ? c : 0]; }
    box(x, y, z, w, h, d, m) { const [a, b] = this._w(m); this.v.box(x + this.ox, y + this.oy, z + this.oz, w, h, d, a); this.b.box(x + this.ox, y + this.oy, z + this.oz, w, h, d, b); return this; }
    ball(x, y, z, rx, ry, rz, m) { const [a, b] = this._w(m); this.v.ball(x + this.ox, y + this.oy, z + this.oz, rx, ry, rz, a); this.b.ball(x + this.ox, y + this.oy, z + this.oz, rx, ry, rz, b); return this; }
    cyl(x, y, z, r, h, m, r2) { const [a, b] = this._w(m); this.v.cyl(x + this.ox, y + this.oy, z + this.oz, r, h, a, r2); this.b.cyl(x + this.ox, y + this.oy, z + this.oz, r, h, b, r2); return this; }
    line(p, q, r, m, r2) { const [a, b] = this._w(m), P = [p[0] + this.ox, p[1] + this.oy, p[2] + this.oz], Q = [q[0] + this.ox, q[1] + this.oy, q[2] + this.oz]; this.v.line(P, Q, r, a, r2); this.b.line(P, Q, r, b, r2); return this; }
    set(x, y, z, m) { this.v.set(x + this.ox, y + this.oy, z + this.oz, m); this.b.set(x + this.ox, y + this.oy, z + this.oz, m ? this.cur + 1 : 0); return this; }
    get(x, y, z) { return this.v.get(x + this.ox, y + this.oy, z + this.oz); }
    boneAt(x, y, z) { return this.b.get(x + this.ox, y + this.oy, z + this.oz) - 1; }
    /* recolour existing cells only (keeps their bone) */
    paint(x, y, z, w, h, d, m) { for (let b = y; b < y + h; b++) for (let c = z; c < z + d; c++) for (let a = x; a < x + w; a++) { const o = this.get(a, b, c); if (o) { const r = typeof m === 'function' ? m(a, b, c, o) : m; if (r !== undefined) this.v.set(a + this.ox, b + this.oy, c + this.oz, r); } } return this; }
    /* mirrored box: s = +1 draws at x, s = -1 at the mirror image */
    mbox(s, x, y, z, w, h, d, m) { return this.box(s > 0 ? x : -x - w + 1, y, z, w, h, d, m); }
    /* first solid cell scanning from the front (+z) at column (x,y) */
    front(x, y) { for (let z = this.oz - 1; z > -this.oz; z--) if (this.get(x, y, z)) return z; return -99; }
    /* split into parts per bone; bind[] = joint positions in cells */
    build(bind, meta = {}) {
      const v = this.v, b = this.b, n = NB, lo = [], hi = [];
      for (let i = 0; i < n; i++) { lo.push([1e9, 1e9, 1e9]); hi.push([-1, -1, -1]); }
      const { sx, sy, sz } = v; let i = 0;
      for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) { if (!v.d[i] || v.d[i] === 255) continue; const k = b.d[i] - 1; if (k < 0) continue; const L = lo[k], H = hi[k];
        if (x < L[0]) L[0] = x; if (y < L[1]) L[1] = y; if (z < L[2]) L[2] = z; if (x > H[0]) H[0] = x; if (y > H[1]) H[1] = y; if (z > H[2]) H[2] = z; }
      const parts = [];
      for (let k = 0; k < n; k++) { if (hi[k][0] < 0) continue; const [x0, y0, z0] = lo[k], w = hi[k][0] - x0 + 1, h = hi[k][1] - y0 + 1, d = hi[k][2] - z0 + 1, p = new K.Vox(w, h, d);
        for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const j = (x + x0) + sx * ((z + z0) + sz * (y + y0)); if (b.d[j] - 1 === k && v.d[j] !== 255) p.d[x + w * (z + d * y)] = v.d[j]; }
        parts.push({ bone: k, vox: p, o: [x0 - this.ox, y0 - this.oy, z0 - this.oz] }); }
      return { cell: meta.cell || .05, bind, parts, ...meta };
    }
  }
  K.Fig = Fig;

  /* ---------- math helpers ---------- */
  const qe = (x, y, z) => { // yaw(y) * pitch(x) * roll(z), allocation-light
    const cy = Math.cos(y / 2), sy = Math.sin(y / 2), cx = Math.cos(x / 2), sx = Math.sin(x / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2);
    // q = qy * qx
    const ax = cy * sx, ay = sy * cx, az = -sy * sx, aw = cy * cx;
    // * qz
    return [ax * cz + ay * sz, ay * cz - ax * sz, aw * sz + az * cz, aw * cz - az * sz];
  };
  const mulM = (a, b, o) => K.m4.mul(a, b, o);
  const sm = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - (1 - t) * (1 - t) * (1 - t);
  const easeIn = t => t * t * t;
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;

  /* ---------- actions: keyframes of partial poses. [t 0..1, {bone:[rx,ry,rz]}, {hy,hz,hx,ease,sx(scale)}] ---------- */
  const A = K.RIG_ACTIONS = {};
  const act = (name, dur, o, keys) => { A[name] = { name, dur, keys, full: !!o.full, hold: !!o.hold, lock: !!o.lock }; };
  // strikes are written for the right hand. anticipation -> fast strike (ease out) -> follow-through -> settle
  act('hit1', .42, {}, [
    [0, {}],
    [.28, { chest: [.05, -.55, 0], spine: [.05, -.2, 0], uaR: [-.5, 0, -.9], faR: [-1.6, 0, 0], uaL: [-.6, 0, .3], faL: [-1.2, 0, 0], head: [0, .3, 0] }, { ease: 'in' }],
    [.5, { chest: [.12, .6, 0], spine: [.08, .25, 0], uaR: [-1.55, .2, -.2], faR: [-.15, 0, 0], uaL: [.3, 0, .25], faL: [-1.3, 0, 0], head: [0, -.35, 0], tool: [1.35, 0, 0] }, { ease: 'out', hz: .08 }],
    [.72, { chest: [.1, .72, 0], spine: [.08, .3, 0], uaR: [-1.2, .5, -.05], faR: [-.25, 0, 0], uaL: [.35, 0, .3], faL: [-1.2, 0, 0], head: [0, -.4, 0], tool: [1.2, 0, 0] }],
    [1, {}]]);
  act('hit2', .42, {}, [
    [0, {}],
    [.28, { chest: [.05, .7, 0], spine: [.05, .25, 0], uaR: [-1.2, .6, .4], faR: [-1.7, 0, 0], uaL: [.2, 0, .3], faL: [-1, 0, 0], head: [0, -.3, 0] }, { ease: 'in' }],
    [.5, { tool: [1.3, 0, 0], chest: [.1, -.6, 0], spine: [.06, -.25, 0], uaR: [-1.4, -.3, -1.2], faR: [-.2, 0, 0], uaL: [-.5, 0, .4], faL: [-1.4, 0, 0], head: [0, .35, 0] }, { ease: 'out', hz: .06 }],
    [.72, { tool: [1.2, 0, 0], chest: [.08, -.7, 0], uaR: [-1.0, -.4, -1.35], faR: [-.3, 0, 0] }],
    [1, {}]]);
  act('hit3', .7, { full: true }, [
    [0, {}],
    [.3, { chest: [-.35, 0, 0], spine: [-.15, 0, 0], uaR: [-2.9, 0, -.2], faR: [-.5, 0, 0], uaL: [-2.8, 0, .2], faL: [-.5, 0, 0], thL: [-.5, 0, .05], shL: [.9, 0, 0], ftL: [-.3, 0, 0], thR: [.25, 0, -.05], shR: [.4, 0, 0], head: [-.2, 0, 0] }, { hy: .12, ease: 'in' }],
    [.52, { chest: [.6, 0, 0], spine: [.35, 0, 0], uaR: [-.9, 0, -.1], faR: [-.15, 0, 0], uaL: [-.9, 0, .1], faL: [-.15, 0, 0], thL: [-1.0, 0, .05], shL: [1.0, 0, 0], ftL: [0, 0, 0], thR: [.5, 0, -.05], shR: [.9, 0, 0], ftR: [.4, 0, 0], head: [.3, 0, 0] }, { hy: -.3, hz: .12, ease: 'out' }],
    [.75, { chest: [.55, 0, 0], spine: [.3, 0, 0], uaR: [-.7, 0, -.1], faR: [-.2, 0, 0], uaL: [-.7, 0, .1], faL: [-.2, 0, 0], thL: [-1.0, 0, .05], shL: [1.0, 0, 0], thR: [.5, 0, -.05], shR: [.9, 0, 0], ftR: [.4, 0, 0], head: [.2, 0, 0] }, { hy: -.28, hz: .1 }],
    [1, {}]]);
  act('thrust', .5, {}, [
    [0, {}],
    [.3, { chest: [0, -.5, 0], uaR: [.4, 0, -.2], faR: [-2.0, 0, 0], uaL: [-1.0, 0, .3], faL: [-.9, 0, 0], thL: [-.3, 0, 0], shL: [.5, 0, 0], thR: [.2, 0, 0], shR: [.3, 0, 0] }, { hy: -.06, hz: -.05, ease: 'in' }],
    [.5, { tool: [1.5, 0, 0], chest: [.25, .45, 0], spine: [.1, .1, 0], uaR: [-1.6, .35, 0], faR: [0, 0, 0], uaL: [.3, 0, .3], faL: [-1.2, 0, 0], thL: [-.8, 0, 0], shL: [.7, 0, 0], ftL: [.1, 0, 0], thR: [.45, 0, 0], shR: [.3, 0, 0], ftR: [.3, 0, 0] }, { hy: -.12, hz: .25, ease: 'out' }],
    [.75, { tool: [1.5, 0, 0], chest: [.2, .4, 0], uaR: [-1.5, .3, 0], faR: [-.1, 0, 0], thL: [-.7, 0, 0], shL: [.7, 0, 0], thR: [.4, 0, 0], shR: [.3, 0, 0], ftR: [.3, 0, 0] }, { hy: -.1, hz: .2 }],
    [1, {}]]);
  act('raise', .55, { hold: true }, [
    [0, {}],
    [.35, { chest: [.25, 0, 0], spine: [.2, 0, 0], uaR: [-.6, 0, -.3], faR: [-.4, 0, 0], uaL: [-.6, 0, .3], faL: [-.4, 0, 0], thL: [-.5, 0, .1], shL: [.9, 0, 0], thR: [-.5, 0, -.1], shR: [.9, 0, 0], ftL: [-.4, 0, 0], ftR: [-.4, 0, 0] }, { hy: -.18, ease: 'in' }],
    [.75, { chest: [-.2, 0, 0], spine: [-.1, 0, 0], uaR: [-2.9, 0, -.35], faR: [-.2, 0, 0], uaL: [-2.9, 0, .35], faL: [-.2, 0, 0], thL: [-.1, 0, .12], shL: [.2, 0, 0], thR: [-.1, 0, -.12], shR: [.2, 0, 0], head: [-.35, 0, 0] }, { hy: -.02, ease: 'out' }],
    [1, { chest: [-.15, 0, 0], spine: [-.08, 0, 0], uaR: [-2.85, 0, -.4], faR: [-.3, 0, 0], uaL: [-2.85, 0, .4], faL: [-.3, 0, 0], thL: [-.15, 0, .12], shL: [.3, 0, 0], thR: [-.15, 0, -.12], shR: [.3, 0, 0], head: [-.3, 0, 0] }, { hy: -.04 }]]);
  act('slam', .75, { full: true }, [
    [0, {}],
    [.35, { chest: [-.35, 0, 0], uaR: [-3.0, 0, -.25], faR: [-.4, 0, 0], uaL: [-3.0, 0, .25], faL: [-.4, 0, 0], thL: [-.2, 0, .1], thR: [-.2, 0, -.1], shL: [.3, 0, 0], shR: [.3, 0, 0], head: [-.3, 0, 0] }, { hy: .05, ease: 'in' }],
    [.55, { chest: [.9, 0, 0], spine: [.45, 0, 0], uaR: [-1.0, 0, -.2], faR: [0, 0, 0], uaL: [-1.0, 0, .2], faL: [0, 0, 0], thL: [-1.2, 0, .2], shL: [1.6, 0, 0], ftL: [-.3, 0, 0], thR: [-1.2, 0, -.2], shR: [1.6, 0, 0], ftR: [-.3, 0, 0], head: [.2, 0, 0] }, { hy: -.42, ease: 'out' }],
    [.8, { chest: [.85, 0, 0], spine: [.4, 0, 0], uaR: [-.9, 0, -.2], faR: [-.1, 0, 0], uaL: [-.9, 0, .2], faL: [-.1, 0, 0], thL: [-1.15, 0, .2], shL: [1.5, 0, 0], ftL: [-.3, 0, 0], thR: [-1.15, 0, -.2], shR: [1.5, 0, 0], ftR: [-.3, 0, 0] }, { hy: -.4 }],
    [1, {}]]);
  act('throw', .6, {}, [
    [0, {}],
    [.4, { chest: [-.2, -.7, 0], spine: [-.1, -.3, 0], uaR: [-2.6, 0, -.6], faR: [-1.2, 0, 0], uaL: [-1.4, 0, .4], faL: [-.3, 0, 0], thL: [-.5, 0, 0], shL: [.3, 0, 0], thR: [.2, 0, 0], head: [-.1, .4, 0] }, { hz: -.08, ease: 'in' }],
    [.58, { chest: [.45, .6, 0], spine: [.2, .25, 0], uaR: [-1.3, .2, -.1], faR: [-.05, 0, 0], uaL: [.4, 0, .4], faL: [-1.1, 0, 0], thL: [-.7, 0, 0], shL: [.6, 0, 0], thR: [.5, 0, 0], shR: [.4, 0, 0], ftR: [.4, 0, 0], head: [.1, -.3, 0] }, { hz: .18, hy: -.08, ease: 'out' }],
    [.8, { chest: [.5, .7, 0], uaR: [-.6, .3, -.1], faR: [-.1, 0, 0], thL: [-.6, 0, 0], shL: [.6, 0, 0], thR: [.45, 0, 0], shR: [.4, 0, 0], ftR: [.4, 0, 0] }, { hz: .15, hy: -.08 }],
    [1, {}]]);
  act('channel', .4, { hold: true }, [
    [0, {}],
    [1, { chest: [.05, 0, 0], uaR: [-1.0, .2, -.35], faR: [-1.2, 0, 0], hdR: [0, 0, 0], uaL: [-1.0, -.2, .35], faL: [-1.2, 0, 0], thL: [-.25, 0, .25], shL: [.45, 0, 0], ftL: [-.2, 0, -.25], thR: [-.25, 0, -.25], shR: [.45, 0, 0], ftR: [-.2, 0, .25], head: [.05, 0, 0] }, { hy: -.1, ease: 'out' }]]);
  act('spin', .65, { full: true }, [
    [0, {}],
    [.15, { hips: [0, -.6, 0], uaR: [-.2, 0, -1.4], uaL: [-.2, 0, 1.4], faR: [-.2, 0, 0], faL: [-.2, 0, 0], thL: [-.4, 0, .1], shL: [.6, 0, 0], thR: [-.4, 0, -.1], shR: [.6, 0, 0] }, { hy: -.1, ease: 'in' }],
    [.8, { hips: [0, TAU + .2, 0], uaR: [-.1, 0, -1.5], uaL: [-.1, 0, 1.5], faR: [-.1, 0, 0], faL: [-.1, 0, 0], thL: [-.3, 0, .15], shL: [.4, 0, 0], thR: [-.3, 0, -.15], shR: [.4, 0, 0], head: [0, -.3, 0] }, { hy: .06, ease: 'out' }],
    [1, { hips: [0, TAU, 0] }]]);
  act('kick', .55, { full: true }, [
    [0, {}],
    [.3, { thR: [-1.4, 0, 0], shR: [1.9, 0, 0], ftR: [-.2, 0, 0], thL: [-.15, 0, 0], shL: [.35, 0, 0], chest: [-.15, 0, 0], uaR: [.5, 0, -.4], uaL: [-.6, 0, .5], faL: [-1.2, 0, 0], faR: [-.9, 0, 0] }, { hy: -.05, hz: -.04, ease: 'in' }],
    [.5, { thR: [-1.7, 0, 0], shR: [.05, 0, 0], ftR: [.3, 0, 0], thL: [.05, 0, 0], shL: [.2, 0, 0], ftL: [.1, 0, 0], chest: [-.4, 0, 0], spine: [-.15, 0, 0], uaR: [.8, 0, -.6], uaL: [.2, 0, .9], faL: [-.7, 0, 0], faR: [-.6, 0, 0], head: [.25, 0, 0] }, { hy: -.02, hz: -.08, ease: 'out' }],
    [.72, { thR: [-1.2, 0, 0], shR: [1.6, 0, 0], ftR: [0, 0, 0], chest: [-.2, 0, 0], uaR: [.4, 0, -.4], uaL: [-.3, 0, .5], faL: [-1.1, 0, 0] }, { hz: -.04 }],
    [1, {}]]);
  act('hurt', .45, {}, [
    [0, {}],
    [.2, { chest: [-.45, .25, .15], spine: [-.2, 0, 0], head: [-.5, -.2, .2], neck: [-.2, 0, 0], uaR: [.6, 0, -.7], faR: [-.8, 0, 0], uaL: [.5, 0, .8], faL: [-.9, 0, 0] }, { hz: -.12, ease: 'out' }],
    [1, {}]]);
  act('down', .7, { full: true, hold: true }, [
    [0, {}],
    [.25, { hips: [-.5, 0, 0], chest: [-.4, 0, 0], head: [-.5, 0, 0], uaR: [-.9, 0, -.9], uaL: [-.9, 0, .9], thL: [-.9, 0, 0], shL: [.6, 0, 0], thR: [-.7, 0, 0], shR: [.4, 0, 0] }, { hy: -.3, hz: -.25, ease: 'in' }],
    [.6, { hips: [-1.62, 0, .05], chest: [.15, 0, 0], head: [.2, .3, 0], uaR: [-2.4, 0, -.6], faR: [-.2, 0, 0], uaL: [-2.6, 0, .9], faL: [-.4, 0, 0], thL: [-.2, 0, .1], shL: [.3, 0, 0], thR: [-.5, 0, -.05], shR: [.9, 0, 0] }, { hy: -.86, hz: -.6, ease: 'out' }],
    [.8, { hips: [-1.52, 0, .05], chest: [.05, 0, 0], head: [.1, .3, 0] }, { hy: -.82, hz: -.6 }],
    [1, { hips: [-1.57, 0, .05], chest: [.08, 0, 0], head: [.15, .35, 0], uaR: [-2.4, 0, -.6], faR: [-.2, 0, 0], uaL: [-2.6, 0, .9], faL: [-.4, 0, 0], thL: [-.2, 0, .1], shL: [.3, 0, 0], thR: [-.5, 0, -.05], shR: [.9, 0, 0] }, { hy: -.84, hz: -.6 }]]);
  act('rise', .9, { full: true }, [
    [0, { hips: [-1.57, 0, .05], chest: [.08, 0, 0], head: [.15, .35, 0], uaR: [-2.4, 0, -.6], uaL: [-2.6, 0, .9], thL: [-.2, 0, .1], shL: [.3, 0, 0], thR: [-.5, 0, -.05], shR: [.9, 0, 0] }, { hy: -.84, hz: -.6 }],
    [.35, { hips: [-.6, 0, 0], chest: [.9, 0, 0], head: [.2, 0, 0], uaR: [.2, 0, -.3], faR: [-.3, 0, 0], uaL: [.2, 0, .3], faL: [-.3, 0, 0], thL: [-2.0, 0, .2], shL: [2.3, 0, 0], ftL: [-.2, 0, 0], thR: [-1.6, 0, -.1], shR: [2.0, 0, 0] }, { hy: -.6, hz: -.3 }],
    [.7, { hips: [0, 0, 0], chest: [.5, 0, 0], spine: [.3, 0, 0], thL: [-1.4, 0, .1], shL: [1.9, 0, 0], ftL: [-.5, 0, 0], thR: [-1.4, 0, -.1], shR: [1.9, 0, 0], ftR: [-.5, 0, 0], uaR: [-.5, 0, -.2], uaL: [-.5, 0, .2] }, { hy: -.38, ease: 'out' }],
    [1, {}]]);
  act('cheer', .9, {}, [
    [0, {}],
    [.25, { uaR: [-.3, 0, -.2], faR: [-2.2, 0, 0], chest: [.15, 0, 0], head: [.15, 0, 0] }, { hy: -.06, ease: 'in' }],
    [.45, { uaR: [-3.0, 0, -.15], faR: [-.3, 0, 0], chest: [-.2, 0, 0], spine: [-.1, 0, 0], head: [-.4, 0, 0], uaL: [-.2, 0, .3], faL: [-1.4, 0, 0] }, { hy: .06, ease: 'out' }],
    [.7, { uaR: [-2.8, 0, -.2], faR: [-.6, 0, 0], chest: [-.15, 0, 0], head: [-.35, 0, 0], uaL: [-.2, 0, .3], faL: [-1.3, 0, 0] }, { hy: .02 }],
    [1, {}]]);
  act('sit', .6, { full: true, hold: true }, [
    [0, {}],
    [.6, { thL: [-1.0, 0, .05], shL: [1.3, 0, 0], thR: [-1.0, 0, -.05], shR: [1.3, 0, 0], chest: [.35, 0, 0], uaR: [-.4, 0, 0], uaL: [-.4, 0, 0] }, { hy: -.3, hz: -.1, ease: 'in' }],
    [1, { thL: [-1.55, 0, .08], shL: [1.55, 0, 0], ftL: [0, 0, 0], thR: [-1.55, 0, -.08], shR: [1.55, 0, 0], ftR: [0, 0, 0], chest: [.05, 0, 0], spine: [-.05, 0, 0], uaR: [-.5, 0, -.1], faR: [-.9, 0, 0], uaL: [-.5, 0, .1], faL: [-.9, 0, 0] }, { hy: -.42, hz: -.12, ease: 'out' }]]);
  act('ride', .5, { full: true, hold: true }, [
    [0, {}],
    [1, { hips: [0, .9, 0], spine: [.1, -.35, 0], chest: [.15, -.35, 0], head: [0, -.2, 0], thL: [-.65, 0, .2], shL: [1.0, 0, 0], ftL: [-.35, -.6, 0], thR: [-.15, 0, -.25], shR: [.8, 0, 0], ftR: [-.6, -.3, 0], uaR: [.1, 0, -.9], faR: [-.4, 0, 0], uaL: [-.6, 0, .9], faL: [-.4, 0, 0] }, { hy: -.16, ease: 'out' }]]);
  act('bow', 1.3, { full: true }, [
    [0, {}],
    [.3, { spine: [.45, 0, 0], chest: [.35, 0, 0], neck: [.15, 0, 0], head: [.1, 0, 0], uaR: [.15, 0, .05], uaL: [.15, 0, -.05] }, { hz: -.05 }],
    [.65, { spine: [.45, 0, 0], chest: [.35, 0, 0], neck: [.15, 0, 0], head: [.1, 0, 0], uaR: [.15, 0, .05], uaL: [.15, 0, -.05] }, { hz: -.05 }],
    [1, {}]]);
  act('roll', .62, { full: true, lock: true }, [
    [0, {}],
    [.15, { hips: [.6, 0, 0], chest: [.7, 0, 0], head: [.6, 0, 0], thL: [-1.6, 0, 0], shL: [2.2, 0, 0], thR: [-1.6, 0, 0], shR: [2.2, 0, 0], uaR: [-1.2, 0, -.2], faR: [-1.2, 0, 0], uaL: [-1.2, 0, .2], faL: [-1.2, 0, 0] }, { hy: -.45, ease: 'in' }],
    [.8, { hips: [TAU - .3, 0, 0], chest: [.7, 0, 0], head: [.6, 0, 0], thL: [-1.8, 0, 0], shL: [2.4, 0, 0], thR: [-1.8, 0, 0], shR: [2.4, 0, 0], uaR: [-.8, 0, -.2], faR: [-1.4, 0, 0], uaL: [-.8, 0, .2], faL: [-1.4, 0, 0] }, { hy: -.5 }],
    [1, { hips: [TAU, 0, 0] }, { hy: -.15, ease: 'out' }]]);

  /* ---------- the rig ---------- */
  const STYLE0 = { mass: 1, spring: 1, sway: 0, tempo: 1, arm: 1, stance: 1, bob: 1, lean: 1, idle: 'stand', armsOut: 0, tool: 'hand' };
  K.Rig = class Rig {
    constructor(def) {
      this.def = def; this.n = NB; this.bones = new Float32Array(16 * NB); this.style = { ...STYLE0, ...(def.style || {}) };
      const c = def.cell, B = def.bind; this.off = []; this.inv = [];
      for (let i = 0; i < NB; i++) { const p = B[i] || [0, 0, 0], q = PARENT[i] >= 0 ? B[PARENT[i]] || [0, 0, 0] : [0, 0, 0]; this.off.push([(p[0] - q[0]) * c, (p[1] - q[1]) * c, (p[2] - q[2]) * c]); this.inv.push([-(512 + p[0]) * c, -(512 + p[1]) * c, -(512 + p[2]) * c]); }
      this.hipH = (B[0] ? B[0][1] : 18) * c; this.legL = this.hipH;
      this.R = new Float32Array(NB * 3); this.S = new Float32Array(NB).fill(1); this.T = [0, 0, 0];
      this.base = new Float32Array(NB * 3); this.tmp = new Float32Array(NB * 3);
      this.W = new Array(NB); for (let i = 0; i < NB; i++) this.W[i] = new Float32Array(16);
      this.world = new Float32Array(16); this.L = new Float32Array(16);
      // state
      this.t = 0; this.phase = 0; this.spd = 0; this.air = 0; this.vy = 0; this.land = 0; this.landK = 0; this.yawPrev = null; this.turn = 0;
      this.mode = { glide: 0, swim: 0, wall: 0, climb: 0, air: 0, move: 0 }; this.a = null; this.aw = 0; this.prevA = null; this.pw = 0;
      this.spr = new Float32Array(12); this.sprV = new Float32Array(12); this.vel = [0, 0, 0]; this.pPrev = null; this.acc = [0, 0];
      this.kite = 0; this.m = { p: [0, 0, 0], yaw: 0, speed: 0, vy: 0, ground: true, aimPitch: 0, scale: 1 };
      this.update(0, this.m);
    }
    mesh() { const d = this.def; if (d._mesh) return d._mesh; const out = new K.MeshOut(1 << 15);
      for (const p of d.parts) K.meshVox(p.vox, out, { bone: p.bone, ox: p.o[0] + 512, oy: p.o[1] + 512, oz: p.o[2] + 512 });
      return d._mesh = { o: out.o.slice(0, out.no), no: out.no, c: out.c.slice(0, out.nc), nc: out.nc }; }
    play(name, o = {}) { const a = A[name]; if (!a) return; if (this.a) { this.prevA = this.a; this.pw = this.aw; }
      this.a = { def: a, name, t: 0, dur: (o.dur || a.dur) / (o.speed || 1), hold: o.hold ?? a.hold, done: false }; this.aw = 0; return this; }
    stop() { if (this.a) this.a.stopping = true; return this; }
    get action() { return this.a && !this.a.stopping ? this.a.name : null; }
    /* ---- locomotion pose into R/T ---- */
    _loco(dt, m) {
      const R = this.R, st = this.style, BIx = BI, sp = this.spd, md = this.mode, t = this.t;
      R.fill(0); this.S.fill(1); this.T[0] = this.T[1] = this.T[2] = 0;
      const set = (b, x, y, z, w = 1) => { const i = BIx[b] * 3; R[i] += x * w; R[i + 1] += y * w; R[i + 2] += z * w; };
      const ground = 1 - md.air, mv = md.move * ground * (1 - md.swim) * (1 - md.wall) * (1 - md.climb);
      // ----- idle (always underneath) -----
      const br = Math.sin(t * 1.7 * st.tempo), br2 = Math.sin(t * .37 + 1.3), idw = (1 - mv) * ground * (1 - md.swim);
      if (idw > 0) {
        const s = st.stance;
        set('thL', -.04, 0, .06 * s, idw); set('thR', .03, 0, -.06 * s, idw); set('shL', .1, 0, 0, idw); set('shR', .06, 0, 0, idw); set('ftL', -.06, 0, -.06 * s, idw); set('ftR', -.09, 0, .06 * s, idw);
        set('hips', 0, .04 * br2, .025 * br2 * st.mass, idw); set('spine', .02, 0, -.02 * br2, idw); set('chest', -.03 + .025 * br, 0, 0, idw);
        set('uaL', .05 - .03 * br, 0, .12 + st.armsOut + .02 * br, idw); set('uaR', .05 - .03 * br, 0, -.12 - st.armsOut - .02 * br, idw);
        set('faL', -.22, 0, 0, idw); set('faR', -.22, 0, 0, idw); set('head', -.02 + .02 * Math.sin(t * .5), .12 * Math.sin(t * .23), 0, idw);
        this.T[1] += (-.012 + .004 * br) * idw * st.mass; this.T[0] += .012 * br2 * idw;
        if (st.idle === 'staff') { set('uaR', -.35, .1, -.1, idw); set('faR', -1.15, 0, .1, idw); set('hdR', 0, 0, .1, idw); }
        else if (st.idle === 'fold') { set('uaL', -.35, -.3, .15, idw); set('faL', -1.6, -.6, 0, idw); set('uaR', -.35, .3, -.15, idw); set('faR', -1.6, .6, 0, idw); }
        else if (st.idle === 'pipe') { set('uaR', -.25, 0, -.08, idw); set('faR', -.9, 0, 0, idw); set('tool', 1.2, 0, 0, idw); }
        else if (st.idle === 'needle') { set('uaR', -.15, .1, -.05, idw); set('faR', -1.0, .2, 0, idw); set('uaL', -.1, -.1, .05, idw); set('faL', -.7, -.3, 0, idw); }
        else if (st.idle === 'heavy') { set('uaL', 0, 0, .18, idw); set('uaR', 0, 0, -.18, idw); set('chest', .1, 0, 0, idw); set('head', -.1, 0, 0, idw); }
      }
      // ----- gait (walk -> run -> sprint, one continuous cycle so feet stay planted) -----
      if (mv > 0) {
        // each leg: stance (foot planted, moves back at exactly ground speed) then swing (lifted, carried forward)
        const w = mv, s = K.clamp(sp, 0, 12), run = K.smooth(2.2, 4.2, s), spr = K.smooth(5.5, 8.5, s), walk = 1 - run;
        const d = lerp(lerp(.6, .37, run), .3, spr), cyc = this.cyc || 1.4, Lg = this.legL * .97, half = Math.min(.9 * Lg, d * cyc / 2);
        const kS = lerp(lerp(1.05, 1.75, run), 2.2, spr), kSt = lerp(.14, .45, run);
        let drop = 0, stanceAny = 0; const zr = {};
        const leg = (side, u) => {
          let z, knee, toe = 0;
          if (u < d) { const f = u / d; z = half * (1 - 2 * f); knee = kSt * Math.sin(Math.PI * f); toe = .55 * K.smooth(.6, 1, f) * (1 - .4 * walk); stanceAny = 1; }
          else { const v = (u - d) / (1 - d); z = -half + 2 * half * sm(v); knee = kS * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.15)), .85) * Math.min(1, s / 1.2 + .25); toe = -.25 * Math.sin(Math.PI * v); }
          const th = Math.asin(K.clamp(z / Lg, -.95, .95)) + knee * .45 * (u < d ? 1 : .35);
          if (u < d) drop = Math.max(drop, Lg * (1 - Math.cos(th)) + .5 * Lg * (1 - Math.cos(knee)) * .5);
          zr[side] = z / (half || 1) * .5;
          set('th' + side, -th, 0, (side === 'L' ? .04 : -.04), w); set('sh' + side, knee, 0, 0, w); set('ft' + side, th - knee + toe, 0, 0, w);
        };
        const uL = this.phase, uR = (this.phase + .5) % 1; leg('L', uL); leg('R', uR);
        const sL = zr.L * 2, sR = zr.R * 2;   // +1 = foot fully forward
        const aA = lerp(lerp(.4, .85, run), 1.15, spr) * st.arm * Math.min(1, .4 + s / 2), el = lerp(lerp(.3, 1.45, run), 1.65, spr);
        set('uaL', -aA * sR * .5 - .05 * run, 0, .1 + st.armsOut * .6, w); set('uaR', -aA * sL * .5 - .05 * run, 0, -.1 - st.armsOut * .6, w);
        set('faL', -el - .35 * Math.max(0, sR) * run, 0, 0, w); set('faR', -el - .35 * Math.max(0, sL) * run, 0, 0, w);
        set('hdL', .1, 0, 0, w); set('hdR', .1, 0, 0, w); set('tool', (st.toolRun || 0) * (.6 + .4 * run), 0, 0, w);
        const lean = lerp(lerp(.06, .3, run), .48, spr) * st.lean; set('hips', lean * .35, 0, 0, w); set('thL', -lean * .35, 0, 0, w); set('thR', -lean * .35, 0, 0, w);
        set('spine', lean * .5, -.08 * sL * (1 + run), 0, w); set('chest', lean * .5, -.12 * sL * (1 + run), 0, w);
        set('hips', 0, .1 * sL * (1 + run * .5), .04 * (zr.L > 0 ? 1 : -1) * Math.abs(zr.L) * walk * (1 + st.sway * 4), w); set('head', -lean * .6, .1 * sL * (1 + run), 0, w); set('neck', -lean * .3, 0, 0, w);
        const fl = stanceAny ? 0 : .035 * run * st.spring;   // flight phase of the run lifts the body
        this.T[1] += (-Math.min(drop, lerp(.09, .06, run)) * (1 + (st.bob - 1) * .5) + fl) * w; this.T[0] += .018 * sL * walk * st.sway * 5 * w;
        // turn lean
        const tl = K.clamp(this.turn * s * .06, -.45, .45); set('hips', 0, 0, -tl, w); set('chest', 0, 0, tl * .3, w);
      }
      // ----- airborne -----
      if (md.air > 0 && md.glide < 1 && md.swim < 1 && md.wall < 1 && md.climb < 1) {
        const w = md.air * (1 - md.glide) * (1 - md.swim) * (1 - md.wall) * (1 - md.climb), up = K.smooth(-3, 3, this.vy), f = 1 - up;
        set('thL', -.9 * up - .25 * f, 0, .08, w); set('shL', 1.5 * up + .5 * f, 0, 0, w); set('ftL', -.2 * up + .35 * f, 0, 0, w);
        set('thR', -.2 * up + .25 * f, 0, -.08, w); set('shR', .7 * up + .35 * f, 0, 0, w); set('ftR', .4 * up + .3 * f, 0, 0, w);
        set('uaL', -1.1 * up + .2 * f, 0, .35 + .7 * f, w); set('faL', -.8 * up - .3 * f, 0, 0, w); set('uaR', .5 * up - .3 * f, 0, -.35 - .7 * f, w); set('faR', -1.0 * up - .3 * f, 0, 0, w);
        set('chest', .12 * up - .1 * f, 0, 0, w); set('head', -.1 * up + .12 * f, 0, 0, w); set('spine', .08 * up, 0, 0, w);
        const fl = Math.sin(t * 9) * f * .12; set('uaL', fl, 0, 0, w); set('uaR', -fl, 0, 0, w);
      }
      // ----- glide (arms out, body tipped forward, kite opens) -----
      if (md.glide > 0) {
        const w = md.glide, f = Math.sin(t * 2.2);
        set('hips', 1.0, 0, .06 * f, w); set('spine', .1, 0, 0, w); set('chest', .05, 0, -.04 * f, w); set('head', -.85, 0, 0, w); set('neck', -.35, 0, 0, w);
        set('uaL', -.25, 0, 1.25 + .05 * f, w); set('faL', -.25, 0, 0, w); set('uaR', -.25, 0, -1.25 + .05 * f, w); set('faR', -.25, 0, 0, w);
        set('thL', .1, 0, .12, w); set('shL', .35 + .05 * f, 0, 0, w); set('ftL', .5, 0, 0, w); set('thR', .25, 0, -.12, w); set('shR', .55 - .05 * f, 0, 0, w); set('ftR', .5, 0, 0, w);
      }
      // ----- swim (front crawl) -----
      if (md.swim > 0) {
        const w = md.swim, q = t * (2.4 + sp * .5), kq = t * 9;
        set('hips', 1.25 - Math.min(.35, sp * .1) * 0, .15 * Math.sin(q), 0, w); set('spine', .05, 0, 0, w); set('chest', 0, -.25 * Math.sin(q), 0, w); set('head', -1.0, .3 * Math.sin(q), 0, w); set('neck', -.3, 0, 0, w);
        set('uaL', -Math.PI + (q % TAU) * 1, 0, .2, w); set('uaR', -Math.PI + ((q + Math.PI) % TAU), 0, -.2, w); set('faL', -.3, 0, 0, w); set('faR', -.3, 0, 0, w);
        set('thL', .2 * Math.sin(kq), 0, .05, w); set('thR', -.2 * Math.sin(kq), 0, -.05, w); set('shL', .25 + .15 * Math.sin(kq + 1), 0, 0, w); set('shR', .25 - .15 * Math.sin(kq + 1), 0, 0, w); set('ftL', .6, 0, 0, w); set('ftR', .6, 0, 0, w);
        this.T[1] += -.45 * w;
      }
      // ----- wall run (body tips away from the wall, fast legs) -----
      if (md.wall > 0) {
        const w = md.wall, p = this.phase * TAU, sL = Math.sin(p), sR = -sL, side = this.wallSide || 1;
        set('hips', 0, 0, .45 * side, w); set('chest', .2, -.2 * sL, -.15 * side, w); set('head', -.1, 0, -.2 * side, w);
        set('thL', -.85 * sL - .1, 0, .05, w); set('thR', -.85 * sR - .1, 0, -.05, w); set('shL', .3 + 1.6 * Math.max(0, Math.cos(p + .25)), 0, 0, w); set('shR', .3 + 1.6 * Math.max(0, Math.cos(p + Math.PI + .25)), 0, 0, w);
        set('uaL', .9 * sL, 0, .5 * (side > 0 ? 1.4 : .3), w); set('uaR', .9 * sR, 0, -.5 * (side < 0 ? 1.4 : .3), w); set('faL', -1.3, 0, 0, w); set('faR', -1.3, 0, 0, w);
      }
      // ----- climb (hand over hand) -----
      if (md.climb > 0) {
        const w = md.climb, q = this.phase * TAU, a = Math.sin(q), b = Math.cos(q);
        set('chest', .25, 0, 0, w); set('spine', .1, 0, 0, w); set('head', -.5, 0, 0, w);
        set('uaL', -2.3 - .55 * a, 0, .3, w); set('faL', -.6 - .5 * Math.max(0, a), 0, 0, w); set('uaR', -2.3 + .55 * a, 0, -.3, w); set('faR', -.6 - .5 * Math.max(0, -a), 0, 0, w);
        set('thL', -.9 + .55 * a, 0, .25, w); set('shL', 1.3 - .4 * a, 0, 0, w); set('thR', -.9 - .55 * a, 0, -.25, w); set('shR', 1.3 + .4 * a, 0, 0, w); set('ftL', -.3, 0, 0, w); set('ftR', -.3, 0, 0, w);
        this.T[2] += -.12 * w; this.T[1] += .03 * b * w;
      }
      // ----- landing squash (additive) -----
      if (this.land > 0) { const k = this.landK, e = Math.sin(Math.min(1, (1 - this.land / .38)) * Math.PI) * k;
        set('thL', -.55 * e, 0, 0); set('shL', 1.0 * e, 0, 0); set('ftL', -.45 * e, 0, 0); set('thR', -.55 * e, 0, 0); set('shR', 1.0 * e, 0, 0); set('ftR', -.45 * e, 0, 0);
        set('spine', .25 * e, 0, 0); set('chest', .15 * e, 0, 0); set('uaL', -.2 * e, 0, .35 * e); set('uaR', -.2 * e, 0, -.35 * e); set('head', -.2 * e, 0, 0);
        this.T[1] -= .2 * e * this.hipH / .9; }
      // ----- breathing (additive) -----
      set('chest', -.015 * br * st.mass, 0, 0); set('uaL', 0, 0, .01 * br); set('uaR', 0, 0, -.01 * br);
    }
    _action(dt) {
      const a = this.a; if (!a && !this.prevA) return;
      const R = this.R, apply = (x, w, moving) => {
        const d = x.def, u = K.clamp(x.t / x.dur, 0, 1), k = d.keys; let j = 0; while (j < k.length - 2 && u > k[j + 1][0]) j++;
        const k0 = k[j], k1 = k[j + 1], span = k1[0] - k0[0] || 1, f = K.clamp((u - k0[0]) / span, 0, 1), es = k1[2] && k1[2].ease, e = es === 'out' ? easeOut(f) : es === 'in' ? easeIn(f) : sm(f);
        const used = d._used || (d._used = [...new Set(k.flatMap(q => Object.keys(q[1])))].map(n => BI[n]));
        const mask = moving && !d.full;
        for (const b of used) { if (mask && LEG.has(b)) continue; const n = BONES[b], v0 = k0[1][n], v1 = k1[1][n], i = b * 3;
          for (let c = 0; c < 3; c++) { const a0 = v0 ? v0[c] : 0, a1 = v1 ? v1[c] : 0, val = lerp(a0, a1, e); R[i + c] = lerp(R[i + c], (b === 0 || n.startsWith('c') ? R[i + c] : 0) + val, w); } }
        if (!mask) { const o0 = k0[2] || {}, o1 = k1[2] || {}; this.T[1] += lerp(o0.hy || 0, o1.hy || 0, e) * w * this.hipH / .9; this.T[2] += lerp(o0.hz || 0, o1.hz || 0, e) * w; this.T[0] += lerp(o0.hx || 0, o1.hx || 0, e) * w; }
      };
      const moving = this.mode.move > .3 && this.mode.air < .5;
      if (this.prevA) { this.pw -= dt / .12; if (this.pw <= 0) this.prevA = null; else apply(this.prevA, this.pw, moving); }
      if (a) {
        a.t += dt; const fin = a.t >= a.dur;
        if (a.stopping || (fin && !a.hold)) { this.aw -= dt / (a.stopping ? .2 : .14); if (this.aw <= 0) { this.a = null; this.aw = 0; return; } }
        else this.aw = Math.min(1, this.aw + dt / .07);
        if (a.hold && fin) a.t = a.dur;
        apply(a, sm(this.aw), moving);
      }
    }
    _springs(dt, m) {
      // secondary motion: chains c0..c5 swing from body velocity/acceleration (in body space), vertical speed and a little flutter
      const st = this.style, ch = this.def.chains || {}, R = this.R, sp = this.spd, md = this.mode;
      const fw = this.accF, sd = this.accS;
      for (let k = 0; k < 6; k++) { const c = ch['c' + k]; if (!c) continue; const i = BI['c' + k] * 3, s = k * 2;
        const flow = (c.flow ?? 1) * K.clamp(sp * .09 + md.glide * .6 + md.swim * .3, 0, 1.25) + (c.vy ?? .5) * K.clamp(this.vy * .05, -.5, .5);
        const flut = (c.flutter ?? .15) * K.clamp(sp / 7 + md.glide, 0, 1.3) * (Math.sin(this.t * (9 + k * 1.7)) + .5 * Math.sin(this.t * 15.3 + k));
        const tx = (c.rx || 0) + (c.dir ?? 1) * (flow + flut * .5) - fw * .03 * (c.dir ?? 1), tz = (c.rz || 0) + sd * .03 + flut * .25 * (c.side || 0);
        const kS = (c.k ?? 60) * st.spring, dS = c.d ?? 7;
        for (const [o, tgt] of [[0, tx], [1, tz]]) { const a = (tgt - this.spr[s + o]) * kS - this.sprV[s + o] * dS; this.sprV[s + o] += a * dt; this.spr[s + o] += this.sprV[s + o] * dt; }
        const mx = c.max ?? 1.6; R[i] += K.clamp(this.spr[s], -mx, mx); R[i + 2] += K.clamp(this.spr[s + 1], -.9, .9);
        if (c.lag && k % 2 === 1) { R[i] += this.spr[s] * c.lag; } }
    }
    update(dt, m) {
      this.m = m; dt = Math.min(dt, .1); this.t += dt; const st = this.style, md = this.mode;
      const sp = m.speed || 0; this.spd = K.damp(this.spd, sp, 10 / st.mass, dt);
      // body-space acceleration (for cloth)
      const p = m.p || [0, 0, 0], yaw = m.yaw || 0;
      if (this.pPrev && dt > 0) { const vx = (p[0] - this.pPrev[0]) / dt, vz = (p[2] - this.pPrev[2]) / dt, fx = Math.sin(yaw), fz = Math.cos(yaw);
        const f = vx * fx + vz * fz, s = vx * fz - vz * fx; this.accF = K.damp(this.accF || 0, (f - (this.vf || 0)) / dt, 8, dt); this.accS = K.damp(this.accS || 0, (s - (this.vs || 0)) / dt, 8, dt); this.vf = f; this.vs = s; }
      else { this.accF = 0; this.accS = 0; }
      this.pPrev = [p[0], p[1], p[2]];
      if (this.yawPrev !== null && dt > 0) this.turn = K.damp(this.turn, K.angDiff(this.yawPrev, yaw) / dt, 6, dt); this.yawPrev = yaw;
      const ground = m.ground !== false, water = (m.water || 0) > .9, fly = !!m.fly && !ground;
      const wall = !!m.wall && !ground && !fly && !water, climb = wall && sp < 2.5 && (m.vy || 0) > -.5, wrun = wall && !climb;
      if (wall && m.wall && m.wall.length) { const fx = Math.cos(yaw), fz = -Math.sin(yaw); this.wallSide = (m.wall[0] * fx + m.wall[2] * fz) > 0 ? -1 : 1; }
      // landing
      if (ground && this.air > .15 && !water) { this.landK = K.clamp(-this.vy / 12, .25, 1) * (.8 + .4 * st.mass); this.land = .38 * (.85 + .3 * st.mass); }
      this.land = Math.max(0, this.land - dt); this.air = ground ? 0 : this.air + dt; this.vy = m.vy || 0;
      const tgt = { air: ground || water ? 0 : 1, glide: fly ? 1 : 0, swim: water ? 1 : 0, wall: wrun ? 1 : 0, climb: climb ? 1 : 0, move: K.smooth(.15, .9, sp) };
      for (const k in tgt) md[k] = K.damp(md[k], tgt[k], k === 'air' ? 14 : 9, dt);
      // gait phase: one cycle per stride length (two steps) so feet match the ground
      const L = this.legL / .88, s = this.spd, cyc = L * (s < 1.5 ? lerp(1.0, 1.45, s / 1.5) : s < 3 ? lerp(1.45, 2.0, (s - 1.5) / 1.5) : s < 5 ? lerp(2.0, 3.0, (s - 3) / 2) : s < 8 ? lerp(3.0, 4.1, (s - 5) / 3) : 4.1 + (s - 8) * .2);
      this.cyc = cyc; this.phase = (this.phase + (wrun ? s * 1.15 : climb ? Math.max(.6, Math.abs(m.vy || 0)) * 1.2 : s) * dt / (cyc * (wrun ? 1 : 1)) / (climb ? .9 : 1)) % 1;
      // kite / glider deploy
      this.kite = K.damp(this.kite, fly ? 1 : 0, fly ? 7 : 10, dt);
      this._loco(dt, m); this._action(dt); this._springs(dt, m);
      // head and chest follow the aim pitch (positive = looking up)
      const ap = K.clamp(m.aimPitch || 0, -1.3, 1.3) * (1 - md.swim) * (1 - md.glide * .5); this.R[BI.chest * 3] += -ap * .2; this.R[BI.neck * 3] += -ap * .25; this.R[BI.head * 3] += -ap * .4;
      if (this.def.onPose) this.def.onPose(this);
      this._matrices(m);
    }
    _matrices(m) {
      const R = this.R, S = this.S, c = this.def.cell, sc = m.scale || 1, yaw = m.yaw || 0, p = m.p || [0, 0, 0];
      // world: translate to feet, yaw, uniform scale, landing squash on y
      const sq = this.land > 0 ? Math.sin(Math.min(1, 1 - this.land / .4) * Math.PI) * this.landK * .06 : 0;
      const wq = qe(0, yaw, 0), Wm = K.m4.trs(p, wq, sc, this.world); Wm[4] *= 1 - sq; Wm[5] *= 1 - sq; Wm[6] *= 1 - sq; Wm[0] *= 1 + sq * .5; Wm[2] *= 1 + sq * .5; Wm[8] *= 1 + sq * .5; Wm[10] *= 1 + sq * .5;
      for (let i = 0; i < NB; i++) {
        const o = this.off[i], q = qe(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]), t = i === 0 ? [o[0] + this.T[0], o[1] + this.T[1], o[2] + this.T[2]] : o;
        K.m4.trs(t, q, S[i], this.L); mulM(i === 0 ? Wm : this.W[PARENT[i]], this.L, this.W[i]);
        const M = this.W[i], v = this.inv[i], B = this.bones, k = i * 16;
        for (let r = 0; r < 3; r++) { B[k + r] = M[r] * c; B[k + 4 + r] = M[4 + r] * c; B[k + 8 + r] = M[8 + r] * c; B[k + 12 + r] = M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + M[12 + r]; }
        B[k + 3] = B[k + 7] = B[k + 11] = 0; B[k + 15] = 1;
      }
    }
    /* world position of a socket */
    sock(name) {
      const so = (this.def.sock || {})[name] || DEFSOCK[name] || ['hips', [0, 0, 0]], b = BI[so[0]], pt = so[1], c = this.def.cell, B = this.def.bind[b];
      return K.m4.point(this.W[b], [(pt[0] - B[0]) * c, (pt[1] - B[1]) * c, (pt[2] - B[2]) * c]);
    }
  };
  const DEFSOCK = {};
  K.Rig.prototype.sockLocal = null;
  /* default sockets are written by the figure builder in def.sock as [bone, figure-cell point] */
  K.RIG_PARENT = PARENT;
}
