'use strict';
/* KAGARI fighters: the six ninja of Kagari (models, styles, metadata), townsfolk and the Moth Clan raiders. DOM-free.
   K.FIGHTERS[id].rig() -> new K.Rig (model built once and shared). K.makeFolk(seed, kind) -> K.Rig (kinds below, plus 'moth'). */
{
  const D = (n, o) => K.defMat('r_' + n, o), M = K.M;
  // ---- materials (prefix r_) ----
  const skinA = D('skinA', { c: '#e9b994', c2: '#d9a27e', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Tane, warm
  const skinB = D('skinB', { c: '#b57c55', c2: '#9f6a46', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Iwao, weathered
  const skinC = D('skinC', { c: '#e2ad84', c2: '#d29b73', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Nagi
  const skinD = D('skinD', { c: '#d9a07a', c2: '#c98e69', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Mio, folk
  const skinE = D('skinE', { c: '#c98f66', c2: '#b77d57', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Bon, folk
  const porc = D('porcelain', { c: '#f1efe8', c2: '#dfe4ea', pat: 'lacquer', rough: .2, spec: .8, hard: 1, snd: 'glass', mass: 1 });
  const skinP = D('skinP', { c: '#efd2bd', c2: '#e2c1aa', pat: 'skin', hard: .5, snd: 'cloth', mass: 1 });     // Tsugu
  const eye = D('eye', { c: '#1d1714', c2: '#2c211b', pat: 'plain', rough: .2, spec: .9, hard: .5, snd: 'cloth' });
  const lip = D('lip', { c: '#7c3a33', c2: '#6e322c', pat: 'plain', hard: .5, snd: 'cloth' });
  const blush = D('blush', { c: '#e59a86', c2: '#dc8c7a', pat: 'skin', hard: .5, snd: 'cloth' });
  const hairS = D('hairSoot', { c: '#55524f', c2: '#6c6864', pat: 'hair', rough: .6, hard: .3, snd: 'cloth', mass: .2 });
  const hairW = D('hairWhite', { c: '#e8e6e1', c2: '#cfcac2', pat: 'hair', rough: .55, hard: .3, snd: 'cloth', mass: .2 });
  const hairK = D('hairBlack', { c: '#1e1c1f', c2: '#2f2c33', pat: 'hair', rough: .5, spec: .35, hard: .3, snd: 'cloth', mass: .2 });
  const hairBr = D('hairBrown', { c: '#3b2a20', c2: '#4e382a', pat: 'hair', rough: .55, hard: .3, snd: 'cloth', mass: .2 });
  const jacket = D('workIndigo', { c: '#24365a', c2: '#2f4670', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const jacketL = D('indigoFade', { c: '#4b5f86', c2: '#5a6f96', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const leather = D('leather', { c: '#6a4429', c2: '#7d5333', pat: 'cloth', rough: .6, hard: .6, burn: .5, snd: 'cloth', mass: .4 });
  const scorch = D('scorch', { c: '#2c1d14', c2: '#3d2a1c', pat: 'cloth', rough: .8, hard: .6, burn: .5, snd: 'cloth', mass: .4 });
  const straw = D('straw', { c: '#c8a865', c2: '#ad8d4c', pat: 'thatch', hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  const copperW = D('copperWire', { c: '#c06a35', c2: '#e2915a', pat: 'metal', rough: .3, spec: .9, hard: 4, snd: 'metal', mass: 4 });
  const goggle = D('goggle', { c: '#f0961d', c2: '#ffd07a', pat: 'glass', rough: .05, spec: 1, glow: .5, hard: .6, snd: 'glass', mass: 1 });
  const gather = D('gather', { c: '#ff7a1c', c2: '#ffe28a', pat: 'flame', glow: 3, light: 9, hard: .5, snd: 'glass', mass: 1 });
  const ochre = D('ochre', { c: '#b07a2c', c2: '#c48c3a', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const marigold = D('marigold', { c: '#e59a1c', c2: '#f2b23a', pat: 'lacquer', rough: .35, spec: .6, hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const storm = D('stormBlue', { c: '#3c5f86', c2: '#4b729b', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  const paper = D('kitePaper', { c: '#f2e6c9', c2: '#e6d6b0', pat: 'shoji', hard: .3, burn: 1, snd: 'cloth', mass: .05 });
  const vermil = D('kiteRed', { c: '#c4432a', c2: '#d55a3a', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .05 });
  const teal = D('teal', { c: '#1f6a6a', c2: '#2a7e7c', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const sedge = D('sedge', { c: '#b39a62', c2: '#9c844f', pat: 'thatch', hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  const veil = D('veil', { c: '#5d86b0', c2: '#7aa0c6', pat: 'cloth', hard: .2, burn: 1, snd: 'cloth', mass: .05 });
  const saffron = D('saffron', { c: '#d6801e', c2: '#e3952f', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const greyR = D('greyRobe', { c: '#5d5c5a', c2: '#6e6c69', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const beadW = D('beadWood', { c: '#5a3520', c2: '#6f4428', pat: 'lacquer', rough: .4, spec: .5, hard: 1.5, snd: 'wood', mass: .6 });
  const whiteR = D('whiteRobe', { c: '#ece9e1', c2: '#dcd8cd', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const brown = D('brownCloth', { c: '#6b4a32', c2: '#7c5940', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const mustard = D('mustard', { c: '#a88a2e', c2: '#b89a3c', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const slate = D('slateCloth', { c: '#4c5560', c2: '#5a6470', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const dust = D('mothDust', { c: '#b9b09c', c2: '#cfc6b0', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const dustD = D('mothDustD', { c: '#8a826f', c2: '#9d957f', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const feather = D('mothFeather', { c: '#d8cfba', c2: '#a69c86', pat: 'thatch', hard: .3, burn: 1, snd: 'cloth', mass: .05 });
  const wrap = D('mothWrap', { c: '#6f6a5e', c2: '#7f7a6c', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const bellC = D('bell', { c: '#9a7434', c2: '#b88f45', pat: 'metal', rough: .3, spec: .9, hard: 7, snd: 'metal', mass: 8 }), bellD = D('bellDark', { c: '#5c4626', c2: '#4f6b58', pat: 'metal', rough: .5, spec: .6, hard: 7, snd: 'metal', mass: 8 });
  const graniteP = M.granite, iron = M.iron, gold = M.gold, gseam = M.goldseam, bronze = M.bronze, rope = M.rope;

  const TAU = Math.PI * 2;
  /* ---------- base body ---------- */
  /* P: foot shin thigh pelvis torso neck head (heights in cells), hipX shX hipW waistW chestW chestD headW headD, skin, limb radii */
  function body(F, P) {
    const J = {}, sk = P.skin;
    J.ankle = P.foot; J.knee = J.ankle + P.shin; J.hip = J.knee + P.thigh; J.waist = J.hip + P.pelvis; J.chestY = J.waist + Math.round(P.torso * .38); J.sh = J.waist + P.torso; J.neck = J.sh + 1; J.headY = J.neck + P.neck; J.top = J.headY + P.head;
    const hx = P.hipX, sx = P.shX, ua = P.ua, fa = P.fa, wy = J.sh - 1;
    J.elbow = wy - ua; J.wrist = J.elbow - fa; J.handY = J.wrist - 2;
    const lr = P.legR || 1.5, ar = P.armR || 1.15;
    for (const s of [1, -1]) { const S = s > 0 ? 'L' : 'R', x = s * hx;
      F.bone('ft' + S).box(x - 1, 0, -1, 3, J.ankle, 5, sk);
      F.bone('sh' + S).line([x, J.knee - .5, 0], [x, J.ankle, 0], lr - .1, sk, lr - .35);
      F.bone('th' + S).line([x, J.hip, 0], [x, J.knee, 0], lr + .25, sk, lr);
      const ax = s * sx, ex = s * (sx + .4);
      F.bone('ua' + S).line([ax, wy, 0], [ex, J.elbow + .5, 0], ar + .15, sk, ar);
      F.bone('fa' + S).line([ex, J.elbow - .5, 0], [ex, J.wrist + .5, .3], ar, sk, ar - .2);
      F.bone('hd' + S).box(Math.round(ex) - (s > 0 ? 0 : 1), J.wrist - 2, -1, 2, 3, 3, sk).set(Math.round(ex) + (s > 0 ? -1 : 1) * 1, J.wrist - 1, 1, sk);
    }
    const hw = P.hipW, ww = P.waistW, cw = P.chestW, cd = P.chestD;
    F.bone('hips').box(-hw, J.hip - 1, -cd + 1, hw * 2 + 1, J.waist - J.hip + 1, cd * 2 - 1, sk);
    F.bone('spine').box(-ww, J.waist, -cd + 1, ww * 2 + 1, J.chestY - J.waist, cd * 2 - 1 + (P.belly || 0), sk);
    if (P.belly) F.ball(0, J.waist + 1, cd - 1, ww - .5, 2.5, P.belly + 1, sk);
    F.bone('chest').box(-cw, J.chestY, -cd, cw * 2 + 1, J.sh - J.chestY, cd * 2 + 1, sk).box(-sx, J.sh - 2, -cd + 1, sx * 2 + 1, 2, cd * 2 - 1, sk);
    F.bone('neck').box(-1, J.sh, -1, 3, J.headY - J.sh, 3, sk);
    // head: rounded block, face at z = hd
    const W = P.headW >> 1, hd = P.headD >> 1, y0 = J.headY, H = P.head;
    F.bone('head').box(-W, y0, -hd, 2 * W + 1, H, 2 * hd + 1, (x, y, z) => ((Math.abs(x) === W) + (Math.abs(z) === hd) + (y === y0 || y === y0 + H - 1) >= 2) ? undefined : sk);
    F.box(-W + 1, y0, -hd + 1, 2 * W - 1, 1, 2 * hd - 1, sk);  // jaw
    J.face = hd; J.W = W; J.hd = hd;
    // ears
    F.set(W + 1, y0 + 2, 0, sk).set(-W - 1, y0 + 2, 0, sk);
    return J;
  }
  /* face: eyes, brows, nose, mouth, blush. o: {eyeY, brow, mouth, blush, lid, nose} */
  function face(F, J, o = {}) {
    const y0 = J.headY, z = J.face, ey = y0 + (o.eyeY ?? 3), sk = o.skin; F.bone('head');
    for (const s of [1, -1]) {
      F.set(s * (o.eyeX ?? 2), ey, z, eye);
      if (o.lid) F.set(s * (o.eyeX ?? 2), ey + 1, z, o.lid);
      if (o.brow) { F.set(s * ((o.eyeX ?? 2) + (o.browOut ?? 0)), ey + 1 + (o.lid ? 1 : 0), z, o.brow); if (o.browW) F.set(s * ((o.eyeX ?? 2) + 1), ey + 1 + (o.lid ? 1 : 0) + (o.browTilt || 0), z, o.brow); }
      if (o.blush) F.set(s * 2, ey - 1, z, blush);
    }
    if (o.nose !== false) F.set(0, ey - 1, z + 1, sk);
    if (o.mouth !== false) { F.set(0, y0 + 1, z, o.mouthM || lip); if (o.wide) { F.set(1, y0 + 1, z, o.mouthM || lip); F.set(-1, y0 + 1, z, o.mouthM || lip); } }
  }
  /* soften the block head: chamfer top corners and top edges of hair/skin on the head bone */
  function roundHead(F, J) {
    const y0 = J.headY, W = J.W, hd = J.hd, ok = new Set([hairS, hairW, hairK, hairBr, skinA, skinB, skinC, skinD, skinE, skinP, porc]), hb = K.RIG_BI.head, kill = [];
    for (let y = y0 + 3; y < y0 + 12; y++) for (let z = -hd - 2; z <= hd + 2; z++) for (let x = -W - 2; x <= W + 2; x++) { const m = F.get(x, y, z); if (!m || !ok.has(m) || F.boneAt(x, y, z) !== hb || F.get(x, y + 1, z)) continue;
      const ax = Math.abs(x) >= W, az = z >= hd || z <= -hd; if ((ax && az) || ((ax || az) && y >= J.top)) kill.push([x, y, z]); }
    for (const [x, y, z] of kill) F.set(x, y, z, 0);
  }
  const sym = f => { f(1, 'L'); f(-1, 'R'); };
  const hash = (x, y, z, s = 0) => K.h3(x, y, z, s);
  const bind = (J, P, extra = {}) => {
    const B = [], ex = P.shX + .4, c = v => [v[0] + .5, v[1] + .5, v[2] + .5];
    const put = (n, v) => B[K.RIG_BI[n]] = c(v);
    put('hips', [0, J.hip, 0]); put('spine', [0, J.waist, 0]); put('chest', [0, J.chestY, 0]); put('neck', [0, J.sh, 0]); put('head', [0, J.headY, 0]);
    sym((s, S) => { put('ua' + S, [s * P.shX, J.sh - 1, 0]); put('fa' + S, [s * ex, J.elbow, 0]); put('hd' + S, [s * ex, J.wrist, 0]); put('th' + S, [s * P.hipX, J.hip, 0]); put('sh' + S, [s * P.hipX, J.knee, 0]); put('ft' + S, [s * P.hipX, J.ankle, 0]); });
    put('tool', [-ex, J.handY, 0]); put('back', [0, J.chestY + 2, -P.chestD]);
    put('c0', [0, J.headY + 2, -J.hd]); put('c1', [0, J.headY - 4, -J.hd - 1]); put('c2', [0, J.sh, -P.chestD]); put('c3', [0, J.chestY - 3, -P.chestD - 1]); put('c4', [0, J.waist, -P.chestD]); put('c5', [0, J.waist, P.chestD]);
    for (const k in extra) put(k, extra[k]);
    return B;
  };
  const sockets = (J, P, tool) => ({ handR: ['hdR', [-(P.shX + .4) + .5, J.handY + .5, .5]], handL: ['hdL', [P.shX + .4 + .5, J.handY + .5, .5]], tool: ['tool', tool || [-(P.shX + .4) + .5, J.handY + .5, 1.5]],
    head: ['head', [.5, J.top + 1, .5]], chest: ['chest', [.5, J.chestY + 2, P.chestD + 1]], back: ['back', [.5, J.chestY + 2, -P.chestD - 2]], footR: ['ftR', [-P.hipX + .5, 0, 1.5]], footL: ['ftL', [P.hipX + .5, 0, 1.5]] });

  /* clothing helpers */
  // jacket/robe torso shell over hips/spine/chest from y0 to top, t cells out from the body
  function torsoShell(F, J, P, m, o = {}) {
    const t = o.t ?? 1, y0 = o.y0 ?? J.hip - 1, cw = P.chestW + t, ww = P.waistW + t, hw = P.hipW + t, cd = P.chestD + t;
    F.bone('chest').box(-cw, J.chestY, -cd, cw * 2 + 1, J.sh - J.chestY, cd * 2 + 1, m).box(-P.shX - t + 1, J.sh - 2, -cd + 1, (P.shX + t - 1) * 2 + 1, 2 + (o.collar ? 1 : 0), cd * 2 - 1, m);
    F.bone('spine').box(-ww, J.waist, -cd + 1 - (o.flat ? 0 : 0), ww * 2 + 1, J.chestY - J.waist, cd * 2 - 1 + (P.belly ? P.belly + 1 : 0), m);
    if (P.belly) F.ball(0, J.waist + 1, P.chestD - 1, P.waistW + t - .5, 2.6, P.belly + 1 + t, m);
    if (y0 < J.waist) F.bone('hips').box(-hw, y0, -cd + 1, hw * 2 + 1, J.waist - y0, cd * 2 - 1, m);
  }
  function sleeve(F, J, P, s, m, o = {}) {
    const S = s > 0 ? 'L' : 'R', ax = s * P.shX, ex = s * (P.shX + .4), r = (P.armR || 1.15) + (o.t ?? .7);
    F.bone('ua' + S).line([ax, J.sh - 1, 0], [ex, J.elbow + .5, 0], r + .2, m, r);
    if (o.fore) F.bone('fa' + S).line([ex, J.elbow - .5, 0], [ex, J.elbow - o.fore, 0], r, m, r + (o.flare || 0));
    if (o.cuff) F.bone(o.fore ? 'fa' + S : 'ua' + S).line([ex, (o.fore ? J.elbow - o.fore : J.elbow + 1), 0], [ex, (o.fore ? J.elbow - o.fore : J.elbow + 1) + 1, 0], r + .3, o.cuff);
  }
  // wide trousers / hakama legs
  function legsCloth(F, J, P, m, o = {}) {
    const lr = (P.legR || 1.5), b = o.bottom ?? J.ankle + 1;
    sym((s, S) => { const x = s * P.hipX; F.bone('th' + S).line([x, J.hip, 0], [x + s * (o.splay || 0), J.knee, 0], lr + (o.t ?? 1), m, lr + (o.t ?? 1) + (o.flare || 0) * .5);
      F.bone('sh' + S).line([x, J.knee - .5, 0], [x, b, 0], lr + (o.t ?? 1) + (o.flare || 0) * .5, m, lr + (o.t ?? 1) + (o.flare || 0)); });
  }
  function sandals(F, J, P, m, strap) { sym((s, S) => { const x = s * P.hipX; F.bone('ft' + S).box(x - 1, 0, -1, 3, 1, 5, m); if (strap) F.box(x - 1, 1, 2, 3, 1, 1, strap).set(x, 1, 3, strap); }); }

  /* ---------- the six ---------- */
  const B = {};
  // Tane the Kilnwright
  B.kiln = () => {
    const F = new K.Fig(), P = { foot: 2, shin: 7, thigh: 8, pelvis: 3, torso: 7, neck: 1, head: 6, hipX: 2, shX: 5, hipW: 3, waistW: 3, chestW: 3, chestD: 2, headW: 7, headD: 7, ua: 5, fa: 5, skin: skinA, armR: 1.25 };
    const J = body(F, P);
    // forearms strong: thicker, rolled sleeve to the elbow
    sym((s, S) => { const ex = s * (P.shX + .4); F.bone('fa' + S).line([ex, J.elbow - .5, 0], [ex, J.wrist + 1, .2], 1.45, skinA, 1.15); sleeve(F, J, P, s, jacket, { t: .8 }); F.bone('ua' + S).line([ex, J.elbow + 1.5, 0], [ex, J.elbow + .5, 0], 2.25, jacketL); });
    torsoShell(F, J, P, jacket, { y0: J.hip - 2, collar: 1 });
    // jacket front opening (crossed collar) and dark trim
    F.bone('chest').paint(-1, J.chestY, P.chestD + 1, 3, J.sh - J.chestY + 1, 1, (x, y) => (x === Math.round((J.sh - y) / 2) - 1 || x === 1 - Math.round((J.sh - y) / 2)) ? jacketL : undefined);
    // wide trousers
    legsCloth(F, J, P, slate, { t: .7, flare: .7, bottom: J.ankle + 1 });
    sym((s, S) => F.bone('sh' + S).box(s * P.hipX - 2, J.ankle + 1, -2, 5, 1, 5, jacketL)); // leg wraps
    sandals(F, J, P, straw, rope);
    // apron: scorched leather from chest to knees, front
    const az = P.chestD + 2;
    F.bone('chest').box(-3, J.chestY, az - 1, 7, J.sh - J.chestY - 1, 1, (x, y, z) => hash(x, y, z, 3) < .25 ? scorch : leather);
    F.bone('spine').box(-3, J.waist, az - 1, 7, J.chestY - J.waist, 1, (x, y, z) => hash(x, y, z, 4) < .3 ? scorch : leather);
    F.bone('hips').box(-4, J.hip - 1, az - 1, 9, J.waist - J.hip + 1, 1, leather);
    F.bone('c5').box(-4, J.knee - 1, az - 1, 9, J.hip - J.knee, 1, (x, y, z) => y < J.knee + 1 || hash(x, y, z, 5) < .35 ? scorch : leather);
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 1, (P.chestD + 2) * 2 + 1, rope); // apron tie
    F.bone('chest').box(-3, J.sh - 1, az - 2, 1, 1, 2, rope).box(3, J.sh - 1, az - 2, 1, 1, 2, rope);
    // jacket back tail
    F.bone('c4').box(-P.hipW - 1, J.hip - 4, -P.chestD - 2, (P.hipW + 1) * 2 + 1, J.waist - J.hip + 3, 1, jacket);
    // head: face, soot hair pinned up, copper wire, goggles on brow
    face(F, J, { skin: skinA, brow: hairS, blush: true, lid: undefined });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').box(-W, y0 + 4, -hd, 2 * W + 1, 3, 2 * hd + 1, hairS).box(-W - 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hairS).box(W + 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hairS)
      .box(-W, y0 + 1, -hd - 1, 2 * W + 1, 6, 1, hairS).box(-W + 1, y0 + 7, -hd + 1, 2 * W - 1, 1, 2 * hd - 2, hairS);
    F.box(-W, y0 + 5, hd, 2 * W + 1, 1, 1, hairS).set(-2, y0 + 4, hd + 1, hairS).set(-3, y0 + 4, hd, hairS).set(2, y0 + 4, hd, hairS); // fringe
    F.ball(0, y0 + 8, -hd + 1, 2.4, 2, 2.2, hairS); // bun
    F.box(-2, y0 + 8, -hd + 1, 5, 1, 1, copperW).box(0, y0 + 7, -hd - 1, 1, 3, 1, copperW).set(2, y0 + 10, -hd + 2, copperW).set(-2, y0 + 10, -hd, copperW);
    // goggles on brow
    F.box(-W - 1, y0 + 5, -hd, 1, 1, 2 * hd + 2, leather).box(W + 1, y0 + 5, -hd, 1, 1, 2 * hd + 2, leather).box(-W, y0 + 5, -hd - 1, 2 * W + 1, 1, 1, leather);
    F.box(-3, y0 + 5, hd + 1, 3, 2, 1, goggle).box(1, y0 + 5, hd + 1, 3, 2, 1, goggle).set(0, y0 + 5, hd + 1, copperW).box(-3, y0 + 7, hd + 1, 7, 1, 1, copperW);
    F.bone('c0').box(-1, y0 + 4, -hd - 2, 3, 3, 1, hairS); F.bone('c1').box(0, y0 - 1, -hd - 2, 1, 5, 1, hairS); // loose lock
    // blowpipe: iron, along +z from the right fist, glowing gather at the tip
    const hx = -(P.shX + .4), hy = J.handY;
    F.bone('tool').line([hx, hy, -7], [hx, hy, 21], .6, iron).line([hx, hy, -8], [hx, hy, -6], .9, leather).line([hx, hy, 3], [hx, hy, 7], .8, leather).ball(hx, hy, 23, 2.2, 2.2, 2.6, gather).ball(hx, hy, 21.5, 1.3, 1.3, 1.3, goggle);
    // tool belt: tongs on the hip
    F.bone('hips').box(P.hipW + 1, J.hip - 5, 0, 1, 7, 1, iron).box(P.hipW + 1, J.hip + 1, -1, 1, 1, 3, leather);
    const b = bind(J, P); roundHead(F, J); return F.build(b, { sock: sockets(J, P, [hx + .5, hy + .5, 24]), height: J.top * .05,
      style: { mass: .95, spring: 1.05, tempo: 1, arm: 1, idle: 'pipe', toolRun: 1.4 }, chains: { c0: { k: 70, d: 6, flow: .6, max: 1 }, c1: { k: 50, d: 5, flow: .4 }, c4: { k: 55, d: 6, flow: .9, max: 1.1 }, c5: { k: 60, d: 7, flow: .5, max: .9, dir: 1 } } });
  };
  // Iwao the Quarryman
  B.stone = () => {
    const F = new K.Fig(80, 110, 70), P = { foot: 2, shin: 9, thigh: 9, pelvis: 3, torso: 10, neck: 1, head: 7, hipX: 3, shX: 9, hipW: 5, waistW: 6, chestW: 7, chestD: 4, headW: 7, headD: 7, ua: 6, fa: 6, skin: skinB, legR: 2.2, armR: 1.9 };
    const J = body(F, P);
    // granite-plated forearms as big as buckets
    sym((s, S) => { const ex = s * (P.shX + .4); F.bone('fa' + S).line([ex, J.elbow - .5, 0], [ex, J.wrist + 1, 0], 2.6, graniteP, 3.4);
      for (let k = 0; k < 4; k++) F.box(Math.round(ex) - 3, J.elbow - 2 - k * 1.4, -3, 7, 1, 7, (x, y, z) => Math.abs(x - ex) + Math.abs(z) > 4 ? undefined : M.graniteD);
      F.bone('hd' + S).box(Math.round(ex) - 2, J.wrist - 3, -2, 4, 4, 4, skinB).box(Math.round(ex) - 2, J.wrist - 3, 2, 4, 2, 1, skinB);
      sleeve(F, J, P, s, ochre, { t: .8 }); });
    torsoShell(F, J, P, ochre, { y0: J.hip - 3, collar: 0 });
    // open half-coat: show chest skin in a V, rope round the waist
    F.bone('chest').paint(-3, J.chestY, P.chestD + 1, 7, J.sh - J.chestY + 1, 1, (x, y) => Math.abs(x) <= (y - J.chestY) * .6 ? skinB : undefined);
    F.bone('chest').paint(-4, J.chestY, P.chestD + 1, 9, J.sh - J.chestY + 1, 1, (x, y, z, o) => o === ochre && Math.abs(Math.abs(x) - (y - J.chestY) * .6) < 1 ? brown : undefined);
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 2, (P.chestD + 2) * 2 + 1, (x, y, z) => (x + y + z) % 3 ? rope : straw);
    F.bone('c5').box(-2, J.waist - 6, P.chestD + 2, 1, 6, 1, rope).box(1, J.waist - 5, P.chestD + 2, 1, 5, 1, rope);
    // short work trousers (to the knee), bare shins and feet
    legsCloth(F, J, P, brown, { t: .8, bottom: J.knee - 2, flare: .5 });
    F.bone('c4').box(-P.hipW - 2, J.hip - 6, -P.chestD - 2, (P.hipW + 2) * 2 + 1, J.waist - J.hip + 5, 1, ochre);
    sym((s, S) => { const x = s * P.hipX; F.bone('ft' + S).box(x - 2, 0, -2, 5, J.ankle, 7, skinB).box(x - 2, 0, 4, 5, 1, 1, skinB); });
    // head: shaved, heavy brow, white braided beard with stone beads
    face(F, J, { skin: skinB, eyeY: 4, brow: hairW, browW: true, mouth: false });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').box(-W, y0 + 5, hd, 2 * W + 1, 1, 1, skinB).box(-W, y0, hd - 1, 2 * W + 1, 3, 2, hairW).box(-W - 1, y0 + 1, -1, 1, 3, 4, hairW).box(W + 1, y0 + 1, -1, 1, 3, 4, hairW)
      .set(0, y0 + 2, hd + 1, skinB).box(-1, y0 + 3, hd + 1, 3, 1, 1, hairW).set(0, y0 + 3, hd + 1, skinB).box(-W + 1, y0 + 7, -hd + 1, 2 * W - 1, 1, 2 * hd - 1, skinB);
    F.bone('c0').box(-2, y0 - 3, hd - 1, 5, 4, 3, hairW).box(-1, y0 - 5, hd - 1, 3, 2, 2, hairW);
    F.bone('c1').box(-1, y0 - 10, hd - 1, 3, 5, 2, (x, y) => (y % 2) ? hairW : M.linen).box(-1, y0 - 11, hd - 1, 3, 1, 2, M.granite).box(-1, y0 - 7, hd - 1, 3, 1, 2, M.granite);
    F.bone('c0').set(-2, y0 - 2, hd + 2, M.granite).set(2, y0 - 2, hd + 2, M.granite);
    const b = bind(J, P, { c0: [0, J.headY, J.hd], c1: [0, J.headY - 5, J.hd] }); roundHead(F, J); return F.build(b, { sock: sockets(J, P), height: J.top * .05,
      style: { mass: 1.6, spring: .7, tempo: .75, arm: .8, bob: 1.3, stance: 1.5, armsOut: .12, lean: .8, idle: 'heavy' },
      chains: { c0: { k: 45, d: 6, flow: .25, max: .6, dir: -1 }, c1: { k: 35, d: 4, flow: .35, max: .8, dir: -1 }, c4: { k: 45, d: 6, flow: .7, max: .9 }, c5: { k: 50, d: 4, flow: .2, max: .6 } } });
  };
  // Nagi the Kite Rider
  B.kite = () => {
    const F = new K.Fig(80, 110, 80), P = { foot: 2, shin: 7, thigh: 8, pelvis: 2, torso: 6, neck: 1, head: 6, hipX: 2, shX: 4, hipW: 2, waistW: 2, chestW: 3, chestD: 2, headW: 7, headD: 7, ua: 5, fa: 4, skin: skinC, legR: 1.3, armR: 1.05 };
    const J = body(F, P);
    sym((s, S) => sleeve(F, J, P, s, marigold, { t: .7, fore: 3, cuff: M.indigo }));
    torsoShell(F, J, P, marigold, { y0: J.hip - 5, collar: 1 });
    F.bone('chest').paint(0, J.chestY, P.chestD + 1, 1, J.sh - J.chestY + 1, 1, M.indigo); // toggle line
    for (let y = J.chestY; y < J.sh; y += 2) F.set(1, y, P.chestD + 2, beadW);
    F.bone('c4').box(-P.hipW - 1, J.knee + 2, -P.chestD - 1, (P.hipW + 1) * 2 + 1, J.hip - J.knee - 4, 1, marigold); // coat tail back
    F.bone('hips').box(-P.hipW - 1, J.hip - 4, -P.chestD, (P.hipW + 1) * 2 + 1, 4, 1, marigold);
    legsCloth(F, J, P, M.indigo, { t: .4, bottom: J.ankle + 1 });
    sym((s, S) => { const x = s * P.hipX; F.bone('sh' + S).box(x - 2, J.ankle, -2, 4, 3, 4, storm); F.bone('ft' + S).box(x - 1, 0, -1, 3, 2, 5, M.beam).box(x - 1, 0, 3, 3, 1, 1, M.beamL); });
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 1, (P.chestD + 2) * 2 + 1, storm);
    // string reel on the right hip
    F.bone('hips').cyl(-P.hipW - 3, J.hip - 2, 0, 2, 1, beadW).cyl(-P.hipW - 3, J.hip - 1, 0, 1.4, 2, M.linen).cyl(-P.hipW - 3, J.hip + 1, 0, 2, 1, beadW).set(-P.hipW - 2, J.hip, 0, M.beam);
    // scarf round the neck, two long tails (chain c2-c3)
    F.bone('neck').box(-3, J.sh, -3, 7, 2, 7, storm);
    F.bone('c2').box(-2, J.sh - 4, -P.chestD - 2, 2, 4, 1, storm).box(1, J.sh - 3, -P.chestD - 2, 2, 3, 1, storm);
    F.bone('c3').box(-2, J.sh - 12, -P.chestD - 3, 2, 8, 1, (x, y) => y === J.sh - 12 ? M.linen : storm).box(1, J.sh - 10, -P.chestD - 3, 2, 7, 1, (x, y) => y === J.sh - 10 ? M.linen : storm);
    // head: windblown short black hair, big eyes
    face(F, J, { skin: skinC, brow: hairK, eyeY: 2, lid: undefined, blush: true });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').box(-W, y0 + 4, -hd, 2 * W + 1, 3, 2 * hd + 1, hairK).box(-W - 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hairK).box(W + 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hairK).box(-W, y0 + 1, -hd - 1, 2 * W + 1, 6, 1, hairK);
    F.box(-W, y0 + 4, hd, 2 * W + 1, 2, 1, (x, y) => (y === y0 + 4 && (x + 10) % 3 === 0) ? undefined : hairK).set(-3, y0 + 3, hd + 1, hairK).set(2, y0 + 3, hd, hairK);
    for (let k = 0; k < 7; k++) F.set(-3 + k, y0 + 7, -hd + (k % 3), hairK).set(-3 + k, y0 + 7 - (k % 2), -hd - 2, hairK); // tufts swept back
    F.box(-2, y0 + 7, -1, 5, 1, 4, hairK);
    F.bone('c0').box(-2, y0 + 3, -hd - 2, 5, 4, 1, hairK).set(-1, y0 + 4, -hd - 3, hairK).set(1, y0 + 5, -hd - 3, hairK);
    // folded kite on the back (bone 'back'): slim bundle with spars
    const bz = -P.chestD - 2;
    F.bone('back').box(-2, J.waist, bz - 2, 5, 17, 2, (x, y) => ((y + x) >> 1) % 2 ? marigold : paper).box(-1, J.waist + 17, bz - 2, 3, 2, 2, marigold).box(0, J.waist + 19, bz - 2, 1, 1, 2, vermil).box(0, J.waist - 3, bz - 3, 1, 25, 1, M.bamboo).box(-3, J.chestY + 4, bz - 3, 7, 1, 1, M.bamboo).box(-3, J.sh - 1, bz - 1, 1, 1, 2, rope).box(3, J.sh - 1, bz - 1, 1, 1, 2, rope);
    // open kite (bone c2's sibling 'c5' is used): diamond 30 x 24 cells, striped, horizontal above the back
    const ky = J.top + 5, kz = -4;
    F.bone('c5');
    for (let z = -16; z <= 16; z++) for (let x = -13; x <= 13; x++) { const e = Math.abs(x) / 13 + Math.abs(z) / 16; if (e > 1) continue;
      const band = Math.floor((z * .55 + x * .3 + 40) / 2.6) % 4, m = e > .93 ? storm : band === 0 ? vermil : band === 2 ? marigold : paper; F.set(x, ky, kz + z, m); }
    F.line([0, ky + 1, kz - 16], [0, ky + 1, kz + 16], .5, M.bamboo).line([-13, ky + 1, kz], [13, ky + 1, kz], .5, M.bamboo).line([-9, ky + 1, kz + 5], [9, ky + 1, kz + 5], .5, M.bamboo);
    F.line([0, ky - 1, kz + 4], [0, J.sh + 1, -P.chestD - 1], .3, M.beam).line([-8, ky - 1, kz], [-1, J.sh + 1, -P.chestD - 1], .3, M.beam).line([8, ky - 1, kz], [1, J.sh + 1, -P.chestD - 1], .3, M.beam);
    // kite tail ribbon from the rear tip
    for (let k = 0; k < 14; k++) F.set(0, ky - (k >> 2), kz - 17 - k, k % 4 < 2 ? vermil : marigold);
    const b = bind(J, P, { c5: [0, J.sh + 1, -P.chestD - 1] }); roundHead(F, J); return F.build(b, { sock: sockets(J, P), height: J.top * .05,
      style: { mass: .8, spring: 1.4, tempo: 1.15, arm: 1.15, bob: 1.25, lean: 1.1, idle: 'stand' },
      chains: { c0: { k: 70, d: 5, flow: .5, max: .9 }, c2: { k: 40, d: 4, flow: .9, max: 1.15, flutter: .4, side: 1 }, c3: { k: 30, d: 3, flow: .4, max: .9, flutter: .5, side: 1 }, c4: { k: 45, d: 5, flow: 1, max: 1.2, flutter: .25 } },
      onPose: r => { const k = r.kite, i = K.RIG_BI; r.S[i.c5] = Math.max(.001, K.smooth(.1, 1, k) * (1 + .12 * Math.sin(Math.min(1, k) * Math.PI))); r.S[i.back] = Math.max(.001, 1 - K.smooth(0, .3, k));
        r.R[i.c5 * 3] = -r.R[i.hips * 3] * .9 + .1 * Math.sin(r.t * 2.1) * k; r.R[i.c5 * 3 + 2] = .08 * Math.sin(r.t * 1.6) * k - r.turn * .1; } });
  };
  // Mio the Ferrywoman
  B.tide = () => {
    const F = new K.Fig(80, 120, 90), P = { foot: 2, shin: 8, thigh: 9, pelvis: 3, torso: 7, neck: 1, head: 6, hipX: 2, shX: 5, hipW: 3, waistW: 2, chestW: 3, chestD: 2, headW: 7, headD: 7, ua: 6, fa: 5, skin: skinD, armR: 1.1, legR: 1.35 };
    const J = body(F, P);
    sym((s, S) => sleeve(F, J, P, s, teal, { t: 1, fore: 4, flare: .6 }));
    torsoShell(F, J, P, teal, { y0: J.hip - 1, collar: 1 });
    F.bone('chest').paint(-1, J.chestY, P.chestD + 1, 3, J.sh - J.chestY + 1, 1, (x, y) => x === Math.round((J.sh - y) / 2) - 1 ? M.linen : undefined);
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 2, (P.chestD + 2) * 2 + 1, M.indigo);
    // coat skirt to the knees: front panel c5, back c4, sides on thighs; white wave line at the hem
    const hem = J.knee - 1, wave = (x, y) => y === hem + 1 + ((Math.sin(x * 1.3) + 1) > 1 ? 1 : 0) ? M.linen : teal;
    sym((s, S) => F.bone('th' + S).box(s * P.hipX - 2, hem, -2, 5, J.hip - hem, 5, (x, y) => wave(x, y)));
    F.bone('c5').box(-3, hem, P.chestD + 1, 7, J.hip - hem, 1, wave); F.bone('c4').box(-4, hem, -P.chestD - 2, 9, J.hip - hem + 1, 1, wave);
    sym((s, S) => { const x = s * P.hipX; F.bone('sh' + S).box(x - 1, J.knee - 3, -1, 3, 1, 3, M.indigo); F.bone('ft' + S).box(x - 1, 0, -1, 3, 1, 5, M.cedar).box(x - 1, 0, 0, 3, 1, 1, M.beam).box(x - 1, 0, 2, 3, 1, 1, M.beam).box(x - 1, 1, 3, 3, 1, 1, M.crimson); });
    face(F, J, { skin: skinD, brow: hairK, lid: undefined });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').box(-W, y0 + 4, -hd, 2 * W + 1, 2, 2 * hd + 1, hairK).box(-W - 1, y0, -hd, 1, 5, 2 * hd - 1, hairK).box(W + 1, y0, -hd, 1, 5, 2 * hd - 1, hairK).box(-W, y0 - 1, -hd - 1, 2 * W + 1, 7, 1, hairK).set(-2, y0 + 4, hd, hairK).set(2, y0 + 4, hd, hairK).set(-1, y0 + 5, hd, hairK);
    // wide sedge hat (conical, about 0.75 m across) with a short blue veil
    const hy = y0 + 6;
    for (let k = 0; k < 5; k++) F.cyl(0, hy + k, 0, 8 - k * 1.7, 1, (x, y, z) => (Math.abs(x) + Math.abs(z) + y) % 4 === 0 ? M.thatchD || sedge : sedge);
    F.cyl(0, hy, 0, 8.4, 1, (x, y, z) => x * x + z * z > 7.6 * 7.6 ? M.beam : undefined).set(0, hy + 5, 0, M.beam);
    F.box(-4, hy - 1, -4, 9, 1, 9, (x, y, z) => Math.abs(x) === 4 || Math.abs(z) === 4 ? rope : undefined);
    F.bone('c0').cyl(0, hy - 1, 0, 8, 1, (x, y, z) => { const r = x * x + z * z; return r > 7 * 7 && z < 3 ? veil : undefined; });
    F.bone('c1').cyl(0, hy - 3, 0, 8, 2, (x, y, z) => { const r = x * x + z * z; return r > 7 * 7 && z < 2 ? (y === hy - 3 ? M.linen : veil) : undefined; });
    // long oar along +z from the right fist: loom, grip, blade at the far end
    const hx = -(P.shX + .4), hyY = J.handY;
    F.bone('tool').line([hx, hyY, -16], [hx, hyY, 26], .7, M.beamL).line([hx, hyY, -17], [hx, hyY, -15], 1, M.beam).box(Math.round(hx) - 2, hyY, 26, 5, 1, 12, M.hinoki).box(Math.round(hx) - 1, hyY, 24, 3, 1, 3, M.hinoki).box(Math.round(hx) - 2, hyY, 37, 5, 1, 1, teal).line([hx, hyY, 4], [hx, hyY, 6], 1, rope);
    const b = bind(J, P, { c0: [0, hy - 1, 0], c1: [0, hy - 2, 0] }); roundHead(F, J); return F.build(b, { sock: sockets(J, P, [hx + .5, hyY + .5, 38]), height: J.top * .05,
      style: { mass: 1, spring: 1, tempo: .95, arm: .95, bob: .9, idle: 'staff', sway: .02, toolRun: .15 },
      chains: { c0: { k: 60, d: 6, flow: .35, max: .6, rx: 0 }, c1: { k: 45, d: 5, flow: .35, max: .7 }, c4: { k: 50, d: 6, flow: .8, max: 1 }, c5: { k: 55, d: 6, flow: .25, max: .7 } } });
  };
  // Bon the Bell Monk
  B.bell = () => {
    const F = new K.Fig(80, 110, 90), P = { foot: 2, shin: 7, thigh: 7, pelvis: 3, torso: 8, neck: 1, head: 6, hipX: 3, shX: 6, hipW: 4, waistW: 4, chestW: 4, chestD: 3, headW: 7, headD: 7, ua: 5, fa: 5, skin: skinE, belly: 2, legR: 1.8, armR: 1.4 };
    const J = body(F, P);
    sym((s, S) => sleeve(F, J, P, s, saffron, { t: .9, fore: 3, flare: .6 }));
    torsoShell(F, J, P, greyR, { y0: J.hip - 2 });
    // saffron over-robe across the left shoulder (kesa-like), bands
    F.bone('chest').paint(-P.chestW - 1, J.chestY, -P.chestD - 1, P.chestW * 2 + 3, J.sh - J.chestY + 1, P.chestD * 2 + 3, (x, y) => (x + (J.sh - y)) > -1 ? ((x + y) % 5 === 0 ? M.persimmon : saffron) : undefined);
    F.bone('spine').paint(-P.waistW - 2, J.waist, -P.chestD - 2, P.waistW * 2 + 5, J.chestY - J.waist, P.chestD * 2 + 6, (x, y) => x > -2 ? saffron : undefined);
    legsCloth(F, J, P, greyR, { t: 1.2, flare: 1.4, bottom: J.ankle });
    F.bone('c5').box(-4, J.knee, P.chestD + 1, 9, J.hip - J.knee, 1, saffron); F.bone('c4').box(-4, J.knee, -P.chestD - 2, 9, J.hip - J.knee, 1, greyR);
    sandals(F, J, P, straw, rope);
    sym((s, S) => F.bone('sh' + S).box(s * P.hipX - 2, J.ankle, -2, 5, 2, 5, M.linen));
    // round calm face, shaved head with stubble shade, closed calm eyes
    face(F, J, { skin: skinE, eyeY: 3, brow: hairBr, wide: true, blush: true });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').paint(-W - 1, y0 + 5, -hd - 1, 2 * W + 3, 3, 2 * hd + 3, (x, y, z) => y >= y0 + 5 && !(z === hd && y === y0 + 5) ? skinE : undefined).box(-W + 1, y0 + 6, -hd + 1, 2 * W - 1, 1, 2 * hd - 1, skinE);
    F.set(2, y0 + 3, hd, M.r_skinE || skinE).set(-2, y0 + 3, hd, skinE).set(2, y0 + 2, hd, eye).set(-2, y0 + 2, hd, eye); // eyes as calm closed lines
    F.box(-W, y0, hd - 1, 1, 2, 1, skinE).box(W, y0, hd - 1, 1, 2, 1, skinE);
    // huge bead necklace: chain c2 (loop) swinging on the chest
    F.bone('c2'); for (let a = 0; a < 26; a++) { const t = a / 26 * TAU, x = Math.round(Math.sin(t) * 5.5), y = J.sh - 1 - Math.round((1 - Math.cos(t)) * 4.6), z = P.chestD + 2 + (Math.cos(t) > .3 ? -4 : 0); if (Math.cos(t) < .5) F.box(x, y, Math.cos(t) > 0 ? z : P.chestD + 2, 1, 1, 1, a % 7 === 0 ? M.crimson : beadW); }
    F.box(-1, J.chestY - 4, P.chestD + 2, 3, 2, 1, M.crimson).box(0, J.chestY - 6, P.chestD + 2, 1, 2, 1, M.crimson);
    // the bell: bronze, ~0.9 m, on a wooden back frame
    const bz = -P.chestD - 8, by0 = J.waist + 3, bellM = (x, y, z) => K.h3(x, y, z, 9) < .12 ? M.bronze : K.h3(x >> 1, y, z >> 1, 8) < .2 ? bellD : bellC;
    F.bone('back');
    for (let k = 0; k < 18; k++) { const r = 4 + Math.pow(k / 17, 2.2) * 2.6 - (k === 17 ? 0 : 0), y = by0 + 17 - k; F.cyl(0, y, bz, r, 1, (x, yy, z) => (x * x + (z - bz) * (z - bz) > (r - 1.2) * (r - 1.2)) || k < 1 ? (k === 3 || k === 12 || k === 16 ? bellD : bellM(x, yy, z)) : undefined); }
    F.box(-4, by0 + 18, bz - 1, 9, 1, 3, bellC).box(-2, by0 + 19, bz, 5, 2, 1, bellD).box(-1, by0 + 19, bz, 3, 1, 1, 0);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) F.set(-3 + j * 3, by0 + 13 - k * 1, bz + 6, M.bronze);
    F.box(-7, by0 - 1, bz - 7, 1, 23, 1, M.beam).box(7, by0 - 1, bz - 7, 1, 23, 1, M.beam).box(-7, by0 - 1, bz + 6, 1, 23, 1, M.beam).box(7, by0 - 1, bz + 6, 1, 23, 1, M.beam)
      .box(-7, by0 + 21, bz - 7, 15, 1, 14, (x, y, z) => Math.abs(x) === 7 || Math.abs(z - bz + .5) > 6 || x === 0 ? M.beam : undefined).box(-7, by0 - 1, bz + 6, 15, 1, 1, M.beam)
      .box(-7, J.chestY + 1, bz + 6, 1, 1, 4, rope).box(7, J.chestY + 1, bz + 6, 1, 1, 4, rope).box(-7, J.waist - 1, bz + 6, 1, 1, 4, rope).box(7, J.waist - 1, bz + 6, 1, 1, 4, rope)
      .line([0, by0 + 20, bz], [0, by0 + 18, bz], .4, rope);
    // deep basket hat hung at the left hip
    F.bone('hips').cyl(P.hipW + 4, J.hip - 6, 0, 3.4, 7, (x, y, z) => ((x + y + z) & 1) ? straw : M.thatchD, 2.6).box(P.hipW + 2, J.hip + 1, 0, 1, 2, 1, rope);
    // log striker in the right fist, along +z
    const hx = -(P.shX + .4), hy = J.handY;
    F.bone('tool').line([hx, hy, -3], [hx, hy, 10], 1.6, M.barkP).line([hx, hy, 9], [hx, hy, 10], 1.7, M.cedar).line([hx, hy, -1], [hx, hy, 1], 1.9, rope);
    const b = bind(J, P); roundHead(F, J); return F.build(b, { sock: sockets(J, P, [hx + .5, hy + .5, 11]), height: J.top * .05,
      style: { mass: 1.3, spring: .9, tempo: .85, arm: .8, bob: 1.1, sway: .06, armsOut: .15, lean: .7, idle: 'fold', toolRun: 1.1 },
      chains: { c2: { k: 35, d: 4, flow: .3, max: .7, dir: -1, side: 1, flutter: .1 }, c4: { k: 45, d: 6, flow: .6, max: .9 }, c5: { k: 45, d: 5, flow: .2, max: .6 } } });
  };
  // Tsugu the Mender
  B.mend = () => {
    const F = new K.Fig(80, 120, 80), P = { foot: 2, shin: 8, thigh: 9, pelvis: 3, torso: 7, neck: 1, head: 6, hipX: 2, shX: 4, hipW: 2, waistW: 2, chestW: 3, chestD: 2, headW: 7, headD: 7, ua: 6, fa: 5, skin: skinP, armR: 1.05, legR: 1.3 };
    const J = body(F, P);
    // porcelain right arm with gold seams
    const seam = (x, y, z) => (Math.abs((x * 3 + y * 5 + z * 2) % 11) === 0 || Math.abs(y - J.elbow) < 1) ? gseam : porc;
    { const ex = -(P.shX + .4); F.bone('faR').line([ex, J.elbow - .5, 0], [ex, J.wrist + .5, .3], 1.1, seam, .9); F.bone('hdR').box(Math.round(ex) - 1, J.wrist - 2, -1, 2, 3, 3, seam); F.bone('uaR').line([-P.shX, J.sh - 1, 0], [ex, J.elbow + .5, 0], 1.25, seam, 1.15); }
    // layered robes: white inner, indigo outer with gold thread trims, long to the shins
    torsoShell(F, J, P, M.indigo, { y0: J.hip - 1, collar: 1 });
    F.bone('chest').paint(-2, J.chestY, P.chestD + 1, 5, J.sh - J.chestY + 1, 1, (x, y) => { const d = Math.round((J.sh - y) * .7); return x === d - 1 || x === 1 - d ? gold : Math.abs(x) < d - 1 ? whiteR : undefined; });
    sleeve(F, J, P, 1, M.indigo, { t: .9, fore: 4, flare: .8 });
    F.bone('uaR').line([-P.shX, J.sh - 1, 0], [-P.shX - .2, J.sh - 3, 0], 2.2, M.indigo); // short sleeve, porcelain arm shows
    const hem = J.ankle + 3;
    sym((s, S) => F.bone('th' + S).box(s * P.hipX - 2, J.knee, -3, 5, J.hip - J.knee, 6, whiteR));
    sym((s, S) => F.bone('sh' + S).box(s * P.hipX - 2, hem, -2, 5, J.knee - hem, 5, (x, y) => y === hem ? gold : whiteR));
    F.bone('c5').box(-3, hem + 1, P.chestD + 1, 7, J.hip - hem - 1, 1, (x, y) => y === hem + 1 || Math.abs(x) === 3 ? gold : M.indigo);
    F.bone('c4').box(-4, hem, -P.chestD - 2, 9, J.hip - hem + 2, 1, (x, y) => y === hem ? gold : M.indigo);
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 2, (P.chestD + 2) * 2 + 1, (x, y) => y === J.waist ? gold : whiteR);
    F.bone('spine').box(1, J.waist - 3, P.chestD + 2, 1, 3, 1, gold);
    sandals(F, J, P, M.lacquerB, gold);
    // face half porcelain with gold seams (right side of the face = -x)
    face(F, J, { skin: skinP, brow: hairW, lid: undefined });
    const y0 = J.headY, W = J.W, hd = J.hd;
    F.bone('head').paint(-W - 1, y0, -hd, W + 1, 6, 2 * hd + 2, (x, y, z, o) => o === skinP ? (x === -1 && y > y0 + 1 || (x + y) % 4 === 0 && z > 0 && x < -1 ? gseam : porc) : undefined);
    F.set(-2, y0 + 3, hd, M.r_goggle ? goggle : eye);
    // long white hair tied low: crown + long tail (c0, c1)
    F.ball(0, y0 + 4, -.5, W + 1, 3.2, hd + 1.2, (x, y, z) => y >= y0 + 4 || z < hd - 1 ? hairW : undefined).box(-W - 1, y0, -hd, 1, 6, 2 * hd, hairW).box(W + 1, y0, -hd, 1, 6, 2 * hd, hairW).box(-W - 1, y0 - 3, hd - 2, 1, 3, 2, hairW).box(W + 1, y0 - 2, hd - 2, 1, 2, 2, hairW).box(-W - 1, y0 + 1, -hd, 1, 5, 2 * hd - 1, hairW).box(W + 1, y0 + 1, -hd, 1, 5, 2 * hd - 1, hairW).box(-W, y0, -hd - 1, 2 * W + 1, 7, 1, hairW)
      .box(-W, y0 + 4, hd, 3, 2, 1, hairW).box(2, y0 + 4, hd, 2, 2, 1, hairW).set(3, y0 + 2, hd, hairW).set(3, y0 + 3, hd, hairW).set(-W, y0 + 1, hd - 1, hairW);
    F.bone('c0').box(-1, y0 - 4, -hd - 2, 3, 6, 2, hairW).box(-1, y0 - 4, -hd - 2, 3, 1, 2, gold);
    F.bone('c1').box(-1, y0 - 16, -hd - 2, 3, 12, 2, (x, y) => y < y0 - 14 ? (x === 0 ? hairW : undefined) : hairW);
    // the gold needle, along +z from the right fist, eye ringed
    const hx = -(P.shX + .4), hy = J.handY;
    F.bone('tool').line([hx, hy, -3], [hx, hy, 18], .5, gold).line([hx, hy, 18], [hx, hy, 21], .4, gseam).set(Math.round(hx), hy + 1, -4, gold).set(Math.round(hx), hy - 1, -4, gold).set(Math.round(hx), hy, -5, gold);
    const b = bind(J, P, { c0: [0, J.headY + 1, -J.hd - 1], c1: [0, J.headY - 4, -J.hd - 1] }); roundHead(F, J); return F.build(b, { sock: sockets(J, P, [hx + .5, hy + .5, 21]), height: J.top * .05,
      style: { mass: .9, spring: 1.1, tempo: 1, arm: .9, lean: 1, idle: 'needle', toolRun: 1.4 },
      chains: { c0: { k: 55, d: 6, flow: .5, max: 1 }, c1: { k: 35, d: 4, flow: .7, max: 1.4, flutter: .25 }, c4: { k: 45, d: 5, flow: .9, max: 1.2, flutter: .2 }, c5: { k: 55, d: 6, flow: .3, max: .7 } } });
  };
  const DEFS = {}; K.FIGHTER_DEF = id => DEFS[id] || (DEFS[id] = B[id]());

  /* ---------- metadata ---------- */
  const mv = (en, zh, de, dz, cd, cost) => ({ en, zh, desc: { en: de, zh: dz }, cd, cost });
  const F0 = (id, o) => ({ id, ...o, rig: () => new K.Rig(K.FIGHTER_DEF(id)) });
  K.FIGHTERS = {
    kiln: F0('kiln', { en: 'Tane', zh: '种', title: { en: 'the Kilnwright', zh: '窑匠' }, line: { en: 'Everything that burns can be shaped.', zh: '凡能烧的，都能塑形。' }, color: '#e8792a', color2: '#24365a', hp: 100, speed: 6.2, jump: 9.0, weight: 1,
      moves: { lmb: mv('Gather', '熔滴', 'Flick a drop of molten glass that sticks and burns.', '甩出一滴熔融玻璃，粘住并燃烧。', .35, 0), q: mv('Kiln Breath', '窑息', 'Blow through the pipe: a cone of fire that lights wood and melts sand to glass.', '对着吹管吹气：一道火焰锥，点燃木头，把沙熔成玻璃。', 6, 25),
        e: mv('Glass Road', '琉璃道', 'Blow a bridge of glass ahead of you to run on; it cools and can shatter.', '在前方吹出一条玻璃桥供奔跑，冷却后可碎裂。', 9, 30), r: mv('Firing Jar', '烧瓮', 'Seal a foe or a house in a glowing clay jar, then fire it.', '把敌人或房屋封入发光的陶瓮，再将其烧制。', 14, 40),
        f: mv('Climbing Kiln', '登窑', 'Raise a stepped kiln up the slope and fire every chamber in turn.', '沿坡升起阶梯窑，逐室点火。', 45, 100) } }),
    stone: F0('stone', { en: 'Iwao', zh: '岩', title: { en: 'the Quarryman', zh: '石工' }, line: { en: 'Mountains are patient. So am I.', zh: '山有耐心，我也有。' }, color: '#b07a2c', color2: '#8f8b84', hp: 160, speed: 5.0, jump: 7.0, weight: 2.2,
      moves: { lmb: mv('Stone Fist', '石拳', 'A slow punch that breaks stone and knocks foes flat.', '缓慢的一拳，能碎石，把敌人击倒。', .6, 0), q: mv('Uproot', '拔屋', 'Tear a whole building loose and lift it; press again to throw it.', '把整座房屋连根拔起举过头顶；再按一次扔出。', 12, 40),
        e: mv('Rise Wall', '立壁', 'Stamp and a wall of rock rises from the ground.', '一跺脚，岩墙从地下升起。', 8, 25), r: mv('Quake Step', '震步', 'A stomp that cracks the ground and shakes nearby buildings apart.', '一记震脚，地面开裂，附近建筑被震散。', 14, 40),
        f: mv('Old Mountain', '老山', 'Become granite for a while: huge, slow, unstoppable.', '一时化为花岗岩：巨大、缓慢、势不可挡。', 50, 100) } }),
    kite: F0('kite', { en: 'Nagi', zh: '凪', title: { en: 'the Kite Rider', zh: '风筝客' }, line: { en: 'The calm is just the wind, waiting.', zh: '风平之时，不过是风在等待。' }, color: '#e59a1c', color2: '#3c5f86', hp: 85, speed: 7.2, jump: 10.5, weight: .8,
      moves: { lmb: mv('Wind Blade', '风刃', 'A thin cut of wind that slices paper, cloth and branches.', '一道细风刃，切开纸、布与枝。', .3, 0), q: mv('Kite Up', '乘风', 'Open the kite and fly; hold to climb, release to glide.', '展开风筝飞行；按住上升，松开滑翔。', 4, 15),
        e: mv('Gust', '一阵风', 'A blast of wind that pushes foes, roofs and loose things away.', '一阵狂风，吹开敌人、屋瓦和松动之物。', 7, 25), r: mv('Call Lightning', '引雷', 'Fly the kite string high and bring lightning down on a spot.', '把风筝线放高，引雷劈向一点。', 15, 45),
        f: mv('Eye of the Storm', '台风眼', 'A typhoon gathers round you; you stand in the calm at its heart.', '台风在你周围成形，你立于风眼的平静之中。', 50, 100) } }),
    tide: F0('tide', { en: 'Mio', zh: '澪', title: { en: 'the Ferrywoman', zh: '渡者' }, line: { en: 'Every river has a far bank.', zh: '每条河都有彼岸。' }, color: '#1f8a88', color2: '#e8e4da', hp: 105, speed: 6.0, jump: 8.5, weight: 1,
      moves: { lmb: mv('Oar Wave', '桨浪', 'Sweep the oar and throw a low wave.', '挥桨，掀起一道低浪。', .45, 0), q: mv('Cutting Stream', '水刃', 'A thin jet of water that cuts through wood and plaster.', '一道细水柱，切开木与灰泥。', 6, 25),
        e: mv('Skiff', '小舟', 'Call a small boat and ride it over water and down streets on a rush of water.', '唤出小舟，乘水流越过水面、冲下街道。', 10, 30), r: mv('Freeze', '冻结', 'Turn water and wet foes to ice.', '把水和湿透的敌人冻成冰。', 14, 40),
        f: mv('High Tide', '大潮', 'The lake rises and a great wave rolls through the district.', '湖水上涨，大浪横扫整个街区。', 55, 100) } }),
    bell: F0('bell', { en: 'Bon', zh: '梵', title: { en: 'the Bell Monk', zh: '钟僧' }, line: { en: 'One stroke, and the whole valley listens.', zh: '一声钟响，满谷皆听。' }, color: '#d6801e', color2: '#7d6a3c', hp: 140, speed: 5.4, jump: 7.5, weight: 1.6,
      moves: { lmb: mv('Toll', '钟声', 'Strike the bell: a ring of sound that knocks back everything close.', '敲钟：一圈声浪，震退近处一切。', .55, 0), q: mv('Resonance', '共鸣', 'Find the note of one material and shatter every block of it nearby.', '找到一种材料的音，震碎附近所有该材料的方块。', 10, 35),
        e: mv('Bell Shelter', '覆钟', 'A great ghost bell drops over you and shields you.', '一口巨大的虚钟罩下，护住你。', 12, 30), r: mv('Silence', '寂', 'Everything falling in the air stops and hangs still.', '空中下落的一切停住，悬于半空。', 16, 40),
        f: mv('Hundred and Eight', '百八钟', 'One hundred and eight tolls; each wave stronger than the last.', '一百零八响，一波强过一波。', 55, 100) } }),
    mend: F0('mend', { en: 'Tsugu', zh: '继', title: { en: 'the Mender', zh: '金继师' }, line: { en: 'Broken is not the end of a thing.', zh: '破碎，并不是一件东西的终点。' }, color: '#ffc94d', color2: '#2b3f66', hp: 95, speed: 6.4, jump: 9.0, weight: .9,
      moves: { lmb: mv('Gold Needle', '金针', 'Throw a gold needle that pins foes in place.', '掷出金针，把敌人钉在原地。', .35, 0), q: mv('Mend', '金继', 'Broken things fly back together, joined by seams of gold.', '破碎之物飞回原处，以金缝相接。', 8, 30),
        e: mv('Thread', '金线', 'Shoot a gold thread, catch a roof or tree and swing.', '射出金线，钩住屋顶或树木荡过去。', 2, 10), r: mv('Porcelain Storm', '碎瓷', 'Your porcelain arm bursts into a storm of shards, then comes back whole.', '瓷臂炸成一阵碎瓷风暴，随后完好复原。', 14, 40),
        f: mv('As It Was', '如初', 'A whole district rebuilds itself, every crack sealed in gold.', '整个街区自行重建，每道裂痕以金封合。', 60, 100) } })
  };

  /* ---------- townsfolk and the Moth Clan ---------- */
  const FOLK = {}, CLOTH = [M.indigo, jacketL, brown, mustard, slate, M.pinecloth, M.persimmon, M.linen, greyR, M.crimson, brown, teal];
  const SKINS = [skinD, skinE, skinA, skinC, skinB], HAIRS = [hairK, hairBr, hairK, hairBr];
  function folk(kind, v) {
    const r = K.rng(v * 7919 + kind.length * 131 + kind.charCodeAt(0)), F = new K.Fig(48, 70, 48, 8), child = kind === 'child', elder = kind === 'elder', big = kind === 'guard' || kind === 'sailor';
    const P = child ? { foot: 1, shin: 5, thigh: 5, pelvis: 2, torso: 5, neck: 1, head: 6, hipX: 1, shX: 3, hipW: 2, waistW: 2, chestW: 2, chestD: 2, headW: 7, headD: 7, ua: 4, fa: 3, armR: .9, legR: 1.1 }
      : { foot: 2, shin: 7 + r.int(0, 1), thigh: 7 + r.int(0, 1), pelvis: 3, torso: 6 + r.int(0, 1) + (big ? 1 : 0), neck: 1, head: 6, hipX: 2, shX: big ? 5 : kind === 'woman' ? 4 : 5, hipW: 3, waistW: kind === 'merchant' ? 3 : 2, chestW: 3, chestD: 2, headW: 7, headD: 7, ua: 5, fa: 5, armR: 1.1, belly: kind === 'merchant' ? 2 : 0 };
    P.skin = r.pick(SKINS); const J = body(F, P), c1 = r.pick(CLOTH), c2 = r.pick(CLOTH), hair = elder ? r.pick([hairW, hairW]) : r.pick(HAIRS);
    const moth = kind === 'moth', monk = kind === 'monk', woman = kind === 'woman';
    const top = moth ? dust : monk ? r.pick([greyR, saffron]) : c1;
    sym((s, S) => sleeve(F, J, P, s, top, { t: woman || monk || moth ? 1.1 : .7, fore: woman || monk || moth ? 3 : 1, flare: woman || moth ? 1 : 0 }));
    torsoShell(F, J, P, top, { y0: J.hip - 2, collar: 1 });
    F.bone('chest').paint(-1, J.chestY, P.chestD + 1, 3, J.sh - J.chestY + 1, 1, (x, y) => x === Math.round((J.sh - y) / 2) - 1 ? (moth ? dustD : M.linen) : undefined);
    F.bone('spine').box(-P.waistW - 2, J.waist, -P.chestD - 2, (P.waistW + 2) * 2 + 1, 1, (P.chestD + 2) * 2 + 1, moth ? wrap : c2 === c1 ? M.linen : c2);
    const long = woman || monk || elder || moth || kind === 'merchant';
    if (long) { const hem = J.ankle + (moth ? 1 : 2); sym((s, S) => { F.bone('th' + S).box(s * P.hipX - 2, J.knee, -3, 5, J.hip - J.knee, 6, top); F.bone('sh' + S).box(s * P.hipX - 2, hem, -2, 5, J.knee - hem, 5, top); });
      F.bone('c5').box(-3, hem, P.chestD + 1, 7, J.hip - hem, 1, top); F.bone('c4').box(-4, hem, -P.chestD - 2, 9, J.hip - hem + 1, 1, top); }
    else { legsCloth(F, J, P, kind === 'farmer' || kind === 'sailor' ? M.indigo : c2, { t: .5, bottom: kind === 'farmer' || kind === 'sailor' ? J.knee - 1 : J.ankle + 1 }); F.bone('c4').box(-P.hipW - 1, J.hip - 3, -P.chestD - 2, (P.hipW + 1) * 2 + 1, J.waist - J.hip + 2, 1, top); }
    sandals(F, J, P, moth ? M.beam : r.chance(.5) ? straw : M.beam, moth ? wrap : r.pick([M.crimson, M.indigo, M.linen]));
    face(F, J, { skin: P.skin, brow: hair, blush: woman || child, eyeY: child ? 2 : 3 });
    const y0 = J.headY, W = J.W, hd = J.hd;
    if (moth) { // feathery hood, face wrapped in cloth with two pale eye slits, folded-wing cloak
      F.bone('head').set(0, y0 + 2, hd + 1, 0).box(-W - 1, y0, -hd - 1, 2 * W + 3, 8, 2 * hd + 2, (x, y, z) => z > hd - 1 && y < y0 + 6 && y > y0 ? undefined : feather).box(-W, y0, hd, 2 * W + 1, 6, 1, wrap).set(-2, y0 + 3, hd, M.lanternW).set(2, y0 + 3, hd, M.lanternW)
        .box(-W, y0 + 8, -hd, 2 * W + 1, 1, hd + 1, feather).box(-2, y0 + 9, -hd - 1, 5, 1, hd, feather).box(-1, y0 + 10, -hd - 2, 3, 1, 3, feather).box(-W - 2, y0 - 1, -hd, 2 * W + 5, 1, 2 * hd + 1, (x, y, z) => (x + z) & 1 ? feather : dustD);
      F.bone('c2'); for (let y = J.knee; y <= J.sh + 1; y++) { const t = (y - J.knee) / (J.sh + 1 - J.knee), w = Math.round(3 + 7 * Math.sin(t * 2.6)); F.box(-w, y, -P.chestD - 3, 2 * w + 1, 1, 1, (x) => x === 0 || Math.abs(x) > w - 2 || (Math.abs(x) + y) % 5 === 0 ? dustD : dust); }
      F.bone('tool').line([-(P.shX + .4), J.handY, -2], [-(P.shX + .4), J.handY, 10], .5, iron).line([-(P.shX + .4), J.handY, 10], [-(P.shX + .4), J.handY - 3, 12], .5, iron).box(Math.round(-(P.shX + .4)) - 1, J.handY - 6, 11, 3, 3, 3, M.lanternW);
    } else {
      // hair
      if (!monk) F.bone('head').box(-W, y0 + 4, -hd, 2 * W + 1, 2 + (woman ? 1 : 0), 2 * hd + 1, hair).box(-W - 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hair).box(W + 1, y0 + 2, -hd, 1, 4, 2 * hd - 1, hair).box(-W, y0 + 1, -hd - 1, 2 * W + 1, 6, 1, hair).box(-W, y0 + 5, hd, 2 * W + 1, 1, 1, hair);
      else F.bone('head').box(-W + 1, y0 + 6, -hd + 1, 2 * W - 1, 1, 2 * hd - 1, P.skin);
      if (woman) F.ball(0, y0 + 7, -hd + 1, 3, 2, 2, hair).box(-3, y0 + 8, -hd + 1, 7, 1, 1, r.pick([M.crimson, gold, beadW]));
      else if (!monk && !child && r.chance(.6)) F.box(-1, y0 + 6, -hd + 1, 3, 2, 3, hair);
      if (elder && kind !== 'woman') F.box(-2, y0 - 1, hd - 1, 5, 2, 2, hair);
      // hats
      const hat = kind === 'farmer' || kind === 'sailor' ? 'kasa' : kind === 'guard' ? 'jingasa' : kind === 'merchant' ? r.pick(['none', 'cap']) : kind === 'monk' ? r.pick(['none', 'kasa']) : r.chance(.25) ? 'band' : 'none';
      if (hat === 'kasa') for (let k = 0; k < 3; k++) F.cyl(0, y0 + 6 + k, 0, 7 - k * 2.3, 1, straw);
      else if (hat === 'jingasa') { F.cyl(0, y0 + 6, 0, 6, 1, M.lacquerB).cyl(0, y0 + 7, 0, 3.5, 1, M.lacquerB); F.bone('chest').box(-P.chestW - 1, J.chestY, -P.chestD - 1, P.chestW * 2 + 3, J.sh - J.chestY, 1, M.lacquerB).box(-P.chestW - 1, J.chestY, P.chestD + 1, P.chestW * 2 + 3, J.sh - J.chestY, 1, M.lacquerB);
        F.bone('tool').line([-(P.shX + .4), J.handY, -8], [-(P.shX + .4), J.handY, 26], .5, M.beam).line([-(P.shX + .4), J.handY, 26], [-(P.shX + .4), J.handY, 30], .5, iron); }
      else if (hat === 'cap') F.box(-W, y0 + 6, -hd, 2 * W + 1, 1, 2 * hd + 1, M.lacquerB);
      else if (hat === 'band') F.box(-W - 1, y0 + 4, -hd - 1, 2 * W + 3, 1, 2 * hd + 3, (x, y, z) => z > hd ? c2 : c2);
      if (kind === 'merchant') F.bone('hips').box(P.hipW + 1, J.hip - 2, 1, 2, 3, 2, M.lacquer);
      if (kind === 'farmer') F.bone('tool').line([-(P.shX + .4), J.handY, -4], [-(P.shX + .4), J.handY, 12], .5, M.beamL).box(Math.round(-(P.shX + .4)) - 1, J.handY - 4, 11, 3, 4, 1, iron);
      if (kind === 'sailor') F.bone('neck').box(-3, J.sh, -3, 7, 1, 7, M.linen);
    }
    const style = { mass: child ? .7 : elder ? 1.1 : big ? 1.15 : 1, spring: child ? 1.4 : 1, tempo: elder ? .8 : 1, arm: elder ? .6 : 1, lean: elder ? 1.6 : 1, idle: elder ? 'fold' : kind === 'guard' ? 'staff' : 'stand', sway: kind === 'merchant' ? .04 : 0 };
    const b = bind(J, P, moth ? { c2: [0, J.sh + 1, -P.chestD - 2] } : {});
    roundHead(F, J); return F.build(b, { sock: sockets(J, P), height: J.top * .05, style, chains: { c4: { k: 50, d: 6, flow: .7, max: 1 }, c5: { k: 55, d: 6, flow: .3, max: .7 }, c2: moth ? { k: 30, d: 4, flow: .9, max: 1.2, flutter: .4 } : undefined } });
  }
  K.FOLK_KINDS = ['man', 'woman', 'child', 'elder', 'monk', 'merchant', 'farmer', 'sailor', 'guard', 'moth'];
  K.makeFolk = (seed, kind) => { kind = K.FOLK_KINDS.includes(kind) ? kind : K.FOLK_KINDS[(seed >>> 0) % 9]; const v = (seed >>> 0) % 6, key = kind + v; return new K.Rig(FOLK[key] || (FOLK[key] = folk(kind, v))); };
}
