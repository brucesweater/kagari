'use strict';
/* KAGARI interface (page only): loading, title, fighter select, HUD, map, pause, settings, how to play, defeat/victory cards, touch controls.
   K.ui.init(), update(dt), toast(en,zh), banner(siteId), travel(siteId), setLang('en'|'zh'), settings (object, saved in localStorage 'kagari.settings').
   Adds K.input.look(dx,dy) and K.input.press(name, down) (names: jump sprint roll lmb q e r f map pause) for touch and tests.
   Listens: toast place boss hurt kill denied mend quest victory mode. Emits: 'select' {id} while choosing a fighter (K.game.fighter is set too). */
if (K.IS_PAGE) {
  const U = K.ui = {};
  const T = (en, zh) => (K.game && K.game.lang === 'zh' && zh) ? zh : en;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tx = (en, zh) => `<span data-en="${esc(en)}" data-zh="${esc(zh || en)}">${esc(T(en, zh))}</span>`;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const snd = (n, o) => { try { K.audio && K.audio.play && K.audio.play(n, o); } catch (e) {} };
  const SLOTS = ['lmb', 'q', 'e', 'r', 'f'], FIDS = ['kiln', 'stone', 'kite', 'tide', 'bell', 'mend'];
  const KEYL = { lmb: ['LMB', '左键'], q: ['Q', 'Q'], e: ['E', 'E'], r: ['R', 'R'], f: ['F', 'F'] };

  /* ---------- fonts (Google Fonts with system fallbacks in style.css) ---------- */
  try { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@600;900&family=Yuji+Syuku&family=Zen+Antique&display=swap'; document.head.appendChild(l); } catch (e) {}

  /* ---------- original line icons (24 px grid, stroke = currentColor) ---------- */
  const P = d => `<path d="${d}"/>`, C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const ICON = {
    'kiln.lmb': P('M12 3c3 4.5 5.5 7.4 5.5 10.2a5.5 5.5 0 0 1-11 0C6.5 10.4 9 7.5 12 3z') + P('M9.5 14a2.5 2.5 0 0 0 2.5 2.5'),
    'kiln.q': P('M2.5 15.5l7-3') + P('M9.5 12.5l11-6.5M9.5 12.5l11 6.5') + P('M13.5 12.5c1.6-.8 1.8-2.4 3.4-2.6M13.5 12.5c1.6.8 1.8 2.4 3.4 2.6'),
    'kiln.e': P('M2 18c4-6.5 16-6.5 20 0') + P('M2 18h20') + P('M7 9.5l.8-2M12 8.2V6M17 9.5l-.8-2'),
    'kiln.r': P('M9 3.5h6M9.5 3.5v2.5C7 7.5 5.5 10 5.5 13.5a6.5 6.5 0 0 0 13 0c0-3.5-1.5-6-4-7.5V3.5') + P('M12 10.5c1.7 2 1.7 3.5 0 5.5-1.7-2-1.7-3.5 0-5.5z'),
    'kiln.f': P('M2 20.5h20') + P('M3 20.5v-3h4v-3h4v-3h4v-3h4v12') + P('M5 18.5v-1M9 15.5v-1M13 12.5v-1M17 9.5v-1') + P('M19 5.5c.8-1 .4-2 1.2-3'),
    'stone.lmb': P('M7 9.5h10a2 2 0 0 1 2 2v3a5.5 5.5 0 0 1-5.5 5.5h-3A5.5 5.5 0 0 1 5 14.5v-3a2 2 0 0 1 2-2z') + P('M9.5 9.5v3M12.5 9.5v3M15.5 9.5v3') + P('M4 4.5l2 2M20 4.5l-2 2M12 2.5v2.5'),
    'stone.q': P('M4.5 14l7.5-5.5 7.5 5.5M6.5 12.7V19h11v-6.3') + P('M12 1.8v5M9.5 4.2L12 1.8l2.5 2.4') + P('M8 19.5l-1.5 3M12 19.5v3M16 19.5l1.5 3'),
    'stone.e': P('M4.5 21V9.5h15V21') + P('M4.5 13.3h15M4.5 17.2h15M9.5 9.5v3.8M14.5 9.5v3.8M12 13.3v3.9M8 17.2V21M16 17.2V21') + P('M8 5.5l4-3 4 3'),
    'stone.r': P('M2 20.5h20') + P('M12 20.5l-2-4 3-2.3-2-4.2') + P('M5 16.5a8 8 0 0 1 3-5.2M19 16.5a8 8 0 0 0-3-5.2M2.5 13a11 11 0 0 1 3-6M21.5 13a11 11 0 0 0-3-6'),
    'stone.f': P('M1.5 20.5l7-12.5 4 6.5 3-4.5 7 10.5z') + P('M6.6 11.4l2 1.3 1.8-1.4') + P('M14 13.6l1.5.9 1.4-.9'),
    'kite.lmb': P('M3.5 19C10.5 17 16.5 10.5 18.5 3.5c1.6 7.5-3.5 15-15 15.5z') + P('M20 13.5l1.5 1M17.5 18l1 1.5'),
    'kite.q': P('M12 2l6.5 8-6.5 9-6.5-9z') + P('M12 2v17M5.5 10h13') + P('M12 19c-2 .8 2 2.2 0 3'),
    'kite.e': P('M2.5 8h11a3 3 0 1 0-3-3') + P('M2.5 12h15a3 3 0 1 1-3 3') + P('M2.5 16h7'),
    'kite.r': P('M13.5 2L6 13h5.5L9.5 22l8.5-12.5h-5.5L14.5 2z'),
    'kite.f': P('M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-12 0 7.5 7.5 0 0 1 15 0'),
    'tide.lmb': P('M2 16c2.5-3.5 5.5-3.5 7.5 0s5 3.5 7.5 0 3.5-2 5-1') + P('M16.5 2.5l-5 9.5') + P('M10.5 10.5l3 1.6'),
    'tide.q': P('M2.5 12h15') + P('M17.5 12l3.5-2v4z') + P('M3 8.5h7M3 15.5h7'),
    'tide.e': P('M3 13.5h18l-3.2 4.2H6.2z') + P('M11 13.5V5l5 6.5') + P('M2 21c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0'),
    'tide.r': P('M12 2v20M3.4 7l17.2 10M3.4 17L20.6 7') + P('M9.8 3.8L12 6l2.2-2.2M9.8 20.2L12 18l2.2 2.2'),
    'tide.f': P('M2 19c2.5 0 3.5-1.3 4.5-3.5 2-5 6-9 10.5-9 3 0 5 2 5 4-2-1-5 0-5 3 0 2 2 4 5 5.5H2z'),
    'bell.lmb': P('M6 16.5c1-1 1-3 1-6a5 5 0 0 1 10 0c0 3 0 5 1 6z') + P('M4.5 16.5h15M12 3.5v2M10.5 19.5h3') + P('M2.5 10a9.5 9.5 0 0 1 1.5-4M21.5 10a9.5 9.5 0 0 0-1.5-4'),
    'bell.q': P('M9 2.5v7a3 3 0 0 0 6 0v-7M12 12.5v9') + P('M4.5 7.5a8 8 0 0 0 0 7M19.5 7.5a8 8 0 0 1 0 7M1.8 5.5a12 12 0 0 0 0 11M22.2 5.5a12 12 0 0 1 0 11'),
    'bell.e': P('M2.5 20.5c0-9.5 4.2-16.5 9.5-16.5s9.5 7 9.5 16.5z') + P('M1.5 20.5h21') + C(12, 12.5, 1.6) + P('M9.8 18.5l2.2-3.3 2.2 3.3'),
    'bell.r': P('M4 4.5h16') + P('M7.5 4.5v6.5M12 4.5v9.5M16.5 4.5v4.5') + C(7.5, 12.6, 1.6) + C(12, 15.6, 1.6) + C(16.5, 10.6, 1.6) + P('M4 20h2M9 20h2M14 20h2M19 20h1'),
    'bell.f': C(12, 12, 3) + C(12, 12, 6.2) + C(12, 12, 9.5) + P('M12 1v2M12 21v2'),
    'mend.lmb': P('M4 20L18.5 5.5') + P('M18.5 5.5a2.2 2.2 0 1 1 2-2.2') + P('M4 20c3.5.3 4.5-3 2-4.2'),
    'mend.q': P('M2.5 10.5h19a9.5 9.5 0 0 1-19 0z') + P('M9 10.5l2 4-2 3.2M14.5 10.5l-1 3.2 2.2 3.8') + P('M18 2.5v3.5M16.2 4.2h3.6'),
    'mend.e': P('M4.5 19.5C6.5 10 12 5 20.5 3.5') + P('M20.5 3.5l-3 .4M20.5 3.5l-.6 3') + C(4.5, 19.5, 1.8),
    'mend.r': P('M3.5 6l4.5 2-3.2 3.2zM14 2.5l4.2 3.2-4.2 1.2zM16 14l5 .8-3 4zM5.5 16l4.2-1.2-1 5zM10.5 9.8l3.2 2.2-3.2 2.2z'),
    'mend.f': P('M3.5 11l8.5-7.5 8.5 7.5M5.5 9.5V20.5h13V9.5') + P('M11 20.5l1.2-4-2-2.2 2.2-3.3') + P('M2 20.5h20')
  };
  const GEN = {
    broken: P('M4 4h16v16H4z') + P('M11 4l-2 5 3 3-2 4 1 4'), mended: P('M4 4h16v16H4z') + P('M11 4l-2 5 3 3-2 4 1 4'),
    fire: P('M5 13h14l-2 4H7z') + P('M8 17l-2 5M16 17l2 5M12 17v5') + P('M12 3c2.5 3 3.5 4.5 3.5 6.5a3.5 3.5 0 0 1-7 0C8.5 7.5 9.5 6 12 3z'),
    jump: P('M12 20V5M6.5 10.5L12 5l5.5 5.5') + P('M5 21h14'), sprint: P('M4 6l6 6-6 6M12 6l6 6-6 6'), roll: P('M20 12a8 8 0 1 1-2.4-5.7') + P('M18 2.5v4.5h-4.5'),
    map: P('M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5z') + P('M9 3.5V18M15 6v14.5'), pause: P('M8.5 5v14M15.5 5v14'), back: P('M15 5l-7 7 7 7'),
    gear: C(12, 12, 3.2) + P('M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'),
    book: P('M4 5.5c3-1.5 5.5-1.5 8 0v14c-2.5-1.5-5-1.5-8 0z') + P('M12 5.5c2.5-1.5 5-1.5 8 0v14c-3-1.5-5.5-1.5-8 0'), play: P('M7 4.5l12 7.5-12 7.5z'), people: C(9, 8, 3) + P('M3.5 20c.5-4 2.5-6 5.5-6s5 2 5.5 6') + C(17, 9, 2.4) + P('M15.5 14.5c2.8-.6 4.8 1.2 5 4.5')
  };
  const svg = (inner, w = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const icon = (fid, slot) => svg(ICON[fid + '.' + slot] || GEN.fire);
  U.ICON = ICON;
  // the fire basket for the loading screen: iron cage on a tripod; the clip rect rises with progress
  const BASKET = `<svg class="k-basket" viewBox="0 0 120 170" aria-hidden="true"><defs>
    <linearGradient id="kfl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a14"/><stop offset=".5" stop-color="#ffa53a"/><stop offset="1" stop-color="#fff1b8"/></linearGradient>
    <radialGradient id="kgl" cx=".5" cy=".6" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
    <clipPath id="kclip"><rect id="kcr" x="0" y="100" width="120" height="100"/></clipPath></defs>
    <ellipse cx="60" cy="50" rx="58" ry="52" fill="url(#kgl)" opacity="var(--p,0)" style="opacity:calc(var(--p,0))"/>
    <g clip-path="url(#kclip)"><path fill="url(#kfl)" d="M33 58c-4-14 6-22 6-34 7 8 7 14 10 18 2-12 8-22 11-36 6 14 4 24 9 32 2-6 6-8 6-16 8 10 10 24 7 36z"/>
      <path fill="#fff3c8" opacity=".85" d="M47 60c-2-8 3-12 4-19 4 6 3 9 6 12 1-6 4-10 5-17 4 10 5 17 3 24z"/></g>
    <g fill="none" stroke="#2b2420" stroke-width="3.2" stroke-linecap="round"><path d="M60 98L24 166M60 98l36 68M60 98v70"/><path d="M42 132h36" stroke-width="2.4"/></g>
    <g fill="none" stroke="#3a312a" stroke-width="3" stroke-linejoin="round"><path d="M26 54q34 66 68 0"/><ellipse cx="60" cy="54" rx="34" ry="6"/>
      <path d="M36 57q8 26 24 37M84 57q-8 26-24 37M48 59q4 24 12 35M72 59q-4 24-12 35M60 60v34" stroke-width="2.2"/><path d="M32 70q28 12 56 0M40 83q20 9 40 0" stroke-width="2"/></g></svg>`;

  /* ---------- settings ---------- */
  const DEF = { q: null, sfx: .85, music: .5, sens: 1, invert: false, fov: 1, shake: 1, freeze: false, rmotion: false };
  const ST = U.settings = Object.assign({}, DEF); try { Object.assign(ST, JSON.parse(localStorage.getItem('kagari.settings') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('kagari.settings', JSON.stringify(ST)); } catch (e) {} };

  /* ---------- input hooks for touch and tests ---------- */
  const I = K.input = K.input || { mx: 0, mz: 0, dx: 0, dy: 0, btn: {}, keys: new Set(), sens: .0025 };
  { let dyS = I.dy || 0; try { Object.defineProperty(I, 'dy', { get: () => dyS, set: v => { if (v === 0 || !ST.invert) dyS = v; else dyS -= (v - dyS); }, configurable: true, enumerable: true }); } catch (e) {} }
  I.look = (dx, dy) => { I.dx = (I.dx || 0) + dx; I.dy = (I.dy || 0) + dy; };
  I.press = (name, down) => {
    const g = K.game, p = g && g.player, play = g && g.mode === 'play';
    if (name === 'map') { if (down) U.toggleMap(); return; }
    if (name === 'pause') { if (down && K.setMode) K.setMode(g.mode === 'pause' ? 'play' : 'pause'); return; }
    I.btn = I.btn || {};
    if (name === 'jump') { I.btn.jump = down; if (down) I.jumpPress = true; return; }
    if (name === 'roll') { I.btn.roll = down; if (down) I.rollPress = true; return; }
    if (name === 'sprint') { I.btn.sprint = down; I.btn.sprintT = down; return; }
    if (SLOTS.includes(name)) { if (I.btn[name] === down) return; I.btn[name] = down; if (play && p && !p.dead && K.powers && K.powers.cast) try { K.powers.cast(p, name, down ? 'down' : 'up'); } catch (e) { K.err && K.err('powers.cast', e); } }
  };

  /* ---------- root and loading screen (made at once, before the world loads) ---------- */
  const root = document.getElementById('ui') || document.body.appendChild(el('div')); if (!root.id) root.id = 'ui';
  const scr = (id, cls, html) => { const e = el('section', 'k-scr ' + (cls || ''), html); e.id = id; root.appendChild(e); return e; };
  const TIPS = [['Every building is made of real parts: break a post and the floor above will fall.', '每座建筑都由真实的构件组成：打断一根柱子，上面的楼板就会塌下来。'],
    ['Tsugu can mend what anyone has broken, seams of gold and all.', '继能修好任何人打碎的东西，连金缝一起。'], ['Press M for the map: click a place to travel there.', '按 M 打开地图，点一个地点即可前往。'],
    ['Nine fire baskets burn across Kagari. Keep them lit.', '篝之国各地燃着九座篝火。让它们一直亮着。'], ['Wood burns, sand melts to glass, plaster cuts like paper.', '木头会燃烧，沙子会熔成玻璃，灰泥像纸一样能被切开。']];
  const LOAD = scr('k-load', 'on', `<div class="k-stars"></div><div class="k-hills"></div><div class="k-ltitle">KAGARI</div>${BASKET}<div class="k-lbar"><i></i></div><div class="k-lmsg" role="status" aria-live="polite"></div><div class="k-ltip"></div>`);
  let loadP = 0, loadDone = false, tipI = 0, tipT = 0;
  const loadTick = dt => {
    const w = K.world, g = K.game, gone = (w && w.ready) || (window.KG && KG.ready) || (g && g.mode && g.mode !== 'title' && g.mode !== 'load'), target = gone ? 1 : w ? clamp(w.progress || 0, 0, .98) : 0; loadP = gone ? 1 : loadP + (Math.max(loadP, target) - loadP) * Math.min(1, dt * 4);
    LOAD.style.setProperty('--p', loadP.toFixed(3)); const cr = LOAD.querySelector('#kcr'); if (cr) cr.setAttribute('y', (64 - loadP * 60).toFixed(1));
    LOAD.querySelector('.k-lmsg').textContent = loadP > .995 ? T('The fire is lit.', '篝火已燃。') : T('Lighting the fire baskets… ', '正在点燃篝火… ') + Math.round(loadP * 100) + '%';
    tipT -= dt; if (tipT <= 0) { tipT = 6; const t = TIPS[tipI++ % TIPS.length]; LOAD.querySelector('.k-ltip').textContent = T(t[0], t[1]); }
    if (gone && !loadDone) { loadDone = true; LOAD.classList.add('done'); setTimeout(() => { LOAD.classList.remove('on'); LOAD.style.display = 'none'; }, 380); }
  };
  { let last = performance.now(); const f = () => { const n = performance.now(); loadTick(Math.min(.1, (n - last) / 1000)); last = n; if (!loadDone) requestAnimationFrame(f); }; requestAnimationFrame(f); const iv = setInterval(() => { if (loadDone) clearInterval(iv); else loadTick(.1); }, 200); }

  /* ---------- language ---------- */
  const relang = (r = root) => { r.querySelectorAll('[data-en]').forEach(e => { e.textContent = T(e.dataset.en, e.dataset.zh); }); r.querySelectorAll('[data-al-en]').forEach(e => e.setAttribute('aria-label', T(e.dataset.alEn, e.dataset.alZh))); };
  U.setLang = l => { if (!K.game) return; K.game.lang = l === 'zh' ? 'zh' : 'en'; try { localStorage.setItem('kagari.lang', K.game.lang); } catch (e) {} document.documentElement.lang = K.game.lang === 'zh' ? 'zh-CN' : 'en';
    relang(); root.querySelectorAll('.k-lang button,[data-langbtn]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === K.game.lang))); if (built) { renderSelect(); buildHudSlots(true); setQuest(true); } };
  const langSeg = () => `<div class="k-lang" role="group" aria-label="Language 语言"><button data-l="en" data-langbtn aria-pressed="false">EN</button><button data-l="zh" data-langbtn aria-pressed="false">中文</button></div>`;
  const ab = (en, zh) => `aria-label="${esc(T(en, zh))}" data-al-en="${esc(en)}" data-al-zh="${esc(zh)}"`;

  /* ---------- screens ---------- */
  let built = false, sheet = null, sheetFrom = null, selIdx = 0, touch = false;
  let TITLE, SEL, HUD, PAUSE, SET, HOW, MAP, DEF_C, WIN_C, TOUCH;
  const F = id => (K.FIGHTERS && K.FIGHTERS[id]) || null;
  const fids = () => { const k = K.FIGHTERS ? Object.keys(K.FIGHTERS) : []; return k.length ? FIDS.filter(i => k.includes(i)).concat(k.filter(i => !FIDS.includes(i))) : FIDS; };

  const buildTitle = () => {
    TITLE = scr('k-title', '', `<div class="k-tcol"><div class="k-mark"><div class="k-big" aria-hidden="true">篝</div><div class="k-name"><b>KAGARI</b><span>${tx('篝之国 · The Country of Fire Baskets', '篝之国 · 守火之国')}</span></div></div>
      <div class="k-gold-rule" style="width:min(300px,80vw)"></div>
      <nav class="k-menu"><button class="k-btn pri" data-a="play">${svg(GEN.play)}${tx('Play', '开始')}<span class="k-kbd">↵</span></button>
      <button class="k-btn" data-a="settings">${svg(GEN.gear)}${tx('Settings', '设置')}</button><button class="k-btn" data-a="how">${svg(GEN.book)}${tx('How to play', '玩法说明')}</button></nav>
      <div class="k-foot">${tx('Six craftsmen. One country. Every wall can fall, and be mended.', '六位匠人，一个国度。每一面墙都能倒下，也能修好。')}</div></div>${langSeg()}`);
    TITLE.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-l]'); if (!b) return; if (b.dataset.l) { U.setLang(b.dataset.l); snd('ui_move'); return; } act(b.dataset.a); });
  };
  const act = a => { snd(a === 'back' || a === 'resume' ? 'ui_back' : 'ui_ok');
    if (a === 'play') { if (K.setMode) K.setMode('select'); }
    else if (a === 'settings' || a === 'how') openSheet(a);
    else if (a === 'resume') K.setMode && K.setMode('play');
    else if (a === 'map') K.setMode && K.setMode('map');
    else if (a === 'fighter') K.setMode && K.setMode('select');
    else if (a === 'title') K.setMode && K.setMode('title');
    else if (a === 'begin') begin();
    else if (a === 'back') closeSheet(); };
  const openSheet = s => { sheetFrom = document.activeElement; sheet = s; if (s === 'settings') syncSettings(); show(); };
  const closeSheet = () => { sheet = null; show(); if (sheetFrom && sheetFrom.focus && document.contains(sheetFrom)) try { sheetFrom.focus(); } catch (e) {} };

  // fighter select
  const buildSelect = () => {
    SEL = scr('k-select', '', `<div class="k-sel k-sign" role="dialog" aria-labelledby="k-selh"><h2 id="k-selh">${tx('Choose your craftsman', '选择你的匠人')}</h2>
      <div class="k-roster" role="tablist" aria-orientation="horizontal"></div><div class="k-gold-rule"></div><div class="k-fd" role="tabpanel" aria-live="polite"></div>
      <div class="k-selbar"><button class="k-btn" data-a="sback">${svg(GEN.back)}${tx('Back', '返回')}</button><button class="k-btn pri" data-a="begin">${svg(GEN.play)}${tx('Begin', '出发')}<span class="k-kbd">↵</span></button>
      <span class="k-hint">${tx('← → or 1–6 to choose', '用 ← → 或 1–6 选择')}</span></div></div>`);
    SEL.addEventListener('click', e => { const t = e.target.closest('[data-f]'); if (t) { pickF(+t.dataset.i); return; } const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'sback') { snd('ui_back'); K.setMode && K.setMode(K.game.player ? 'pause' : 'title'); } else act(b.dataset.a); });
  };
  const renderSelect = () => { if (!SEL) return; const ids = fids(), ro = SEL.querySelector('.k-roster');
    ro.innerHTML = ids.map((id, i) => { const f = F(id) || { en: id, zh: id, title: { en: '', zh: '' }, color: '#c33' }; return `<button class="k-ftab" role="tab" data-f="${id}" data-i="${i}" aria-selected="${i === selIdx}" tabindex="${i === selIdx ? 0 : -1}">
      <span class="k-seal" style="--c:${f.color}">${esc((f.zh || id)[0])}</span><span><span class="k-n">${esc(T(f.en, f.en))}</span><span class="k-t">${esc(f.title ? T(f.title.en, f.title.zh) : '')}</span></span><span class="k-num">${i + 1}</span></button>`; }).join('');
    const id = ids[selIdx], f = F(id); const fd = SEL.querySelector('.k-fd'); if (!f) { fd.innerHTML = `<p>${esc(id)}</p>`; return; }
    const bar = (v, a, b) => `<i style="--v:${Math.round(clamp((v - a) / (b - a), .08, 1) * 100)}%"></i>`;
    fd.innerHTML = `<div class="k-fname"><b>${esc(T(f.en, f.en + ' ' + f.zh))}</b><span>${esc(T(f.title.en, f.title.zh))}${K.game.lang === 'zh' ? '' : ' · ' + esc(f.zh)}</span></div>
      <p class="k-line">“${esc(T(f.line.en, f.line.zh))}”</p><div class="k-stats"><span>${T('Health', '体力')}${bar(f.hp, 60, 170)}</span><span>${T('Speed', '速度')}${bar(f.speed, 4.5, 7.5)}</span><span>${T('Jump', '跳跃')}${bar(f.jump, 6.5, 11)}</span></div>
      <ul class="k-moves">${SLOTS.map(s => { const m = f.moves && f.moves[s]; if (!m) return ''; return `<li><span class="k-mi">${icon(id, s)}</span><span><b>${esc(T(m.en, m.zh))}</b> <span class="k-kbd">${T(...KEYL[s])}</span><p>${esc(T(m.desc.en, m.desc.zh))}</p></span>
        <span class="k-meta"><span>${m.cd}s</span><span>${m.cost ? m.cost + ' ' + T('ember', '烬') : T('free', '无消耗')}</span></span></li>`; }).join('')}</ul>`; };
  const pickF = (i, quiet) => { const ids = fids(); selIdx = (i + ids.length) % ids.length; const id = ids[selIdx]; if (K.game) K.game.fighter = id; K.emit && K.emit('select', { id }); renderSelect(); if (!quiet) snd('ui_move');
    const t = SEL.querySelector(`[data-i="${selIdx}"]`); if (t && SEL.contains(document.activeElement) && document.activeElement.classList.contains('k-ftab')) t.focus(); };
  const begin = () => { const id = fids()[selIdx]; const g = K.game; if (K.startPlay) { if (g.player && g.player.fighter === id) K.setMode('play'); else K.startPlay(id); } };

  // HUD
  const buildHud = () => {
    HUD = scr('k-hud', 'pass', `<div class="k-lowv"></div><div class="k-flash"></div><div class="k-kpop" aria-hidden="true"></div><div class="k-fhint k-slip" role="status" aria-live="polite"></div><div class="k-tl"><div class="k-count" ${ab('Blocks broken and mended', '破坏与修复的方块')}><span>${svg(GEN.broken, 1.6)}<b class="k-nb">0</b></span><span style="color:var(--gold2)">${svg(GEN.mended, 1.6)}<b class="k-nm">0</b></span></div><div class="k-quest k-slip"></div></div>
      <div class="k-top"><div class="k-comp" aria-hidden="true"></div><div class="k-boss" role="status"><b></b><div class="k-bb"><i></i></div></div><div class="k-toasts" role="status" aria-live="polite"></div></div>
      <div class="k-reticle"><svg viewBox="-17 -17 34 34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle r="1.6" fill="currentColor" stroke="none"/><path d="M-9 0h-4M9 0h4M0 -9v-4M0 9v4"/>
        <path class="r-lift" d="M-12 -6v-6h6M12 -6v-6h-6M-12 6v6h6M12 6v6h-6"/><path class="r-cut" d="M-14 0h28" stroke-width="1.2"/></svg><span class="k-rl"></span></div>
      <div class="k-banner" aria-live="polite"><div class="k-bz"></div><div class="k-brule"></div><div class="k-be"></div></div>
      <div class="k-vit"><span class="k-seal"></span><div class="k-bars"><div class="k-bar hp"><em>${tx('Health', '体力')}</em><i class="k-lag"></i><i class="k-v"></i><b class="k-bn"></b></div><div class="k-bar ki"><em>${tx('Ember', '烬')}</em><i class="k-v"></i><b class="k-bn"></b></div></div></div>
      <div class="k-slots"></div><div class="k-keys"><div><span class="k-kbd">M</span>${tx('Map', '地图')}</div><div><span class="k-kbd">Esc</span>${tx('Pause', '暂停')}</div></div>`);
    buildCompass();
  };
  let slotFid = null; const slotEls = {};
  const buildHudSlots = force => { const p = K.game && K.game.player; const fid = p ? p.fighter : null; if (!HUD || (!force && fid === slotFid)) return; slotFid = fid; const f = F(fid), box = HUD.querySelector('.k-slots');
    box.innerHTML = SLOTS.map(s => { const m = f && f.moves && f.moves[s]; return `<div class="k-slot${s === 'f' ? ' ult' : ''}" data-s="${s}" title="${esc(m ? T(m.en, m.zh) : s)}">${icon(fid, s)}<div class="k-cd"></div><div class="k-cdn"></div>${m && m.cost ? `<span class="k-cost">${m.cost}</span>` : ''}<span class="k-kbd">${T(...KEYL[s])}</span></div>`; }).join('');
    for (const s of SLOTS) slotEls[s] = { e: box.querySelector(`[data-s="${s}"]`), cd: 0, st: '' }; const seal = HUD.querySelector('.k-vit .k-seal'); seal.textContent = f ? f.zh[0] : '篝'; seal.style.setProperty('--c', f ? f.color : '#c33');
    if (TOUCH) layoutTouch(); };
  // compass strip: cardinal letters, ticks, sites and fire baskets
  const comp = [];
  const buildCompass = () => { const box = HUD.querySelector('.k-comp'); box.innerHTML = ''; comp.length = 0;
    const add = (cls, html, b, extra) => { const e = el('div', 'k-cm ' + cls, html); box.appendChild(e); comp.push(Object.assign({ e, b }, extra)); };
    // bearing convention: yaw 0 looks +z (south), yaw = atan2(dx, dz)
    [['N', '北', Math.PI], ['E', '东', Math.PI / 2], ['S', '南', 0], ['W', '西', -Math.PI / 2]].forEach(([en, zh, b]) => add('card', `<span data-en="${en}" data-zh="${zh}">${T(en, zh)}</span>`, b));
    for (let a = 0; a < 360; a += 15) if (a % 90) add('tick', '', a * Math.PI / 180);
    const SH = { hiwa: 'Hiwa', castle: 'Sumi Castle', shrine: 'Shrine', temple: 'Temple', thatch: 'Thatch Hollow', yumoto: 'Yumoto', bamboo: 'Bamboo Sea', cedars: 'Cedars', volcano: 'Okibi', harbor: 'Harbour' };
    for (const k in (K.SITES || {})) { const s = K.SITES[k], en = SH[k] || s.en.replace(/^The /, ''); add('site', `<b></b><span data-en="${esc(en)}" data-zh="${esc(s.zh)}">${esc(T(en, s.zh))}</span>`, null, { x: s.x, z: s.z, id: k }); }
    let B = []; try { B = K.BEACONS || []; } catch (e) {} for (const b of B) add('fire', svg(GEN.fire, 2), null, { x: b.x, z: b.z, beacon: b }); };
  const updCompass = () => { const cam = K.cam; if (!cam) return; const yaw = cam.yaw, span = Math.PI / 2, here = cam.p;
    for (const c of comp) { let b = c.b; if (b === null) b = Math.atan2(c.x - here[0], c.z - here[2]); let r = b - yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); const x = 50 - r / span * 50;
      if (x < -5 || x > 105 || (c.x !== undefined && Math.hypot(c.x - here[0], c.z - here[2]) < 25)) { if (c.vis !== false) { c.e.style.display = 'none'; c.vis = false; } continue; }
      if (c.vis !== true) { c.e.style.display = ''; c.vis = true; } c.e.style.left = x.toFixed(2) + '%'; c.x0 = x; if (c.beacon) c.e.classList.toggle('lit', !!c.beacon.lit); }
    // names only where they do not collide, the ones nearest the centre win
    const shown = []; comp.filter(c => c.id && c.vis).sort((a, b) => Math.abs(a.x0 - 50) - Math.abs(b.x0 - 50)).forEach(c => { const ok = !shown.some(x => Math.abs(x - c.x0) < 17) && Math.abs(c.x0 - 50) < 42; if (ok) shown.push(c.x0); if (c.lab !== ok) { c.lab = ok; c.e.classList.toggle('nolab', !ok); } }); };
  // quest line
  let questKey = '';
  const setQuest = force => { if (!HUD) return; const g = K.game, q = g && g.quest, box = HUD.querySelector('.k-quest'); let html = '';
    if (q) { const t = typeof q === 'string' ? q : q.text ? T(q.text.en, q.text.zh) : q.en ? T(q.en, q.zh) : q.step ? T(q.step.en, q.step.zh) : ''; const head = q.title ? T(q.title.en, q.title.zh) : T('Quest', '任务');
      const n = q.n !== undefined ? ` <b>${q.n}/${q.of || 9}</b>` : ''; if (t) html = `<small>${esc(head)}</small>${esc(t)}${n}`; }
    else if (g && g.mode === 'play') { let B = []; try { B = K.BEACONS || []; } catch (e) {} const lit = B.filter(b => b.lit).length; if (B.length) html = `<small>${T('The nine fire baskets', '九座篝火')}</small>${T('Keep every fire basket burning', '守住每一座篝火')} <b>${lit}/${B.length}</b>`; }
    if (force || html !== questKey) { questKey = html; box.innerHTML = html; } };
  // toasts
  const toasts = [];
  U.toast = (en, zh, o = {}) => { if (!HUD) { pendingToasts.push([en, zh]); return; } const box = HUD.querySelector('.k-toasts'); const last = toasts[toasts.length - 1];
    if (last && last.en === en) { last.t = o.t || 3.6; return; } const e = el('div', 'k-toast k-slip', `<span data-en="${esc(en)}" data-zh="${esc(zh || en)}">${esc(T(en, zh))}</span>`); box.appendChild(e); toasts.push({ e, en, t: o.t || 3.6 });
    while (toasts.length > 4) toasts.shift().e.remove(); };
  const pendingToasts = [];
  // place banner
  let bannerT = 0, curSite = null, siteCheck = 0; const seen = new Set();
  U.banner = id => { const s = K.SITES && K.SITES[id]; if (!s || !HUD) return; const b = HUD.querySelector('.k-banner'); b.querySelector('.k-bz').textContent = s.zh; b.querySelector('.k-be').textContent = s.en; b.classList.add('on'); bannerT = 4.2; seen.add(id); };
  const siteAt = p => { let best = null, bd = 1e9; for (const k in (K.SITES || {})) { const s = K.SITES[k], d = Math.hypot(p[0] - s.x, p[2] - s.z) / s.r; if (d < bd) { bd = d; best = k; } } return [best, bd]; };
  // boss
  let boss = null, bossT = 0;
  // reticle state from the player's aim
  const NAT = new Set(['grass', 'grassD', 'grassDry', 'moss', 'forest', 'dirt', 'path', 'mud', 'clay', 'sand', 'gravel', 'rake', 'rock', 'basalt', 'cliff', 'mossrock', 'ash', 'scoria', 'snow', 'water', 'spring', 'fall', 'lava']);
  const reticle = p => { const r = HUD.querySelector('.k-reticle'), h = p.aim && p.aim.hit; let st = '', lab = '';
    if (h && h.m !== undefined) { const M = K.MATS && K.MATS[h.m], nm = M ? M.name : '', d = h.t !== undefined ? h.t : Math.hypot(h.p[0] - p.p[0], h.p[1] - p.p[1], h.p[2] - p.p[2]), built = nm && !NAT.has(nm);
      if (p.fighter === 'stone' && built && d < 45) { st = 'lift'; lab = T('Uproot', '拔起'); }
      else if ((p.fighter === 'kite' || p.fighter === 'tide') && M && M.hard <= 2.5 && d < 40) { st = 'cut'; lab = T('Can cut', '可切开'); }
      else if (d < 60) st = 'hit'; }
    if (r.dataset.st !== st) { r.dataset.st = st; r.className = 'k-reticle ' + st; r.querySelector('.k-rl').textContent = lab; } };
  let lagHp = 1, lowHp = false, flashT = 0;
  const updHud = dt => { const g = K.game, p = g.player; if (!p) return; buildHudSlots(false); const f = F(p.fighter);
    const hp = clamp(p.hp / (p.hpMax || 100), 0, 1), ki = clamp(p.ki / (p.kiMax || 100), 0, 1); lagHp = hp > lagHp ? hp : lagHp + (hp - lagHp) * Math.min(1, dt * 2.2);
    const hb = HUD.querySelector('.k-bar.hp'), kb = HUD.querySelector('.k-bar.ki'); hb.querySelector('.k-v').style.setProperty('--v', hp.toFixed(3)); hb.querySelector('.k-lag').style.setProperty('--v', lagHp.toFixed(3)); kb.querySelector('.k-v').style.setProperty('--v', ki.toFixed(3));
    hb.querySelector('.k-bn').textContent = Math.ceil(p.hp) + ' / ' + Math.round(p.hpMax || 100); kb.querySelector('.k-bn').textContent = Math.floor(p.ki); if ((hp < .25) !== lowHp) { lowHp = hp < .25; HUD.querySelector('.k-vit').classList.toggle('low', lowHp); }
    for (const s of SLOTS) { const o = slotEls[s]; if (!o || !o.e) continue; const m = f && f.moves && f.moves[s], cdm = (p.cdMax && p.cdMax[s]) || (m && m.cd) || 1, cd = clamp((p.cd && p.cd[s] || 0) / cdm, 0, 1);
      const short = !!(m && m.cost && p.ki < m.cost), st = (short ? 's' : '') + (I.btn && I.btn[s] ? 'a' : ''); if (Math.abs(cd - o.cd) > .004 || (cd === 0 && o.cd)) { o.e.style.setProperty('--cd', cd.toFixed(3)); const n = (p.cd && p.cd[s]) || 0; o.e.querySelector('.k-cdn').textContent = n > .05 && cdm > 1.5 ? (n < 9.5 ? n.toFixed(1) : Math.ceil(n)) : ''; if (cd === 0 && o.cd > 0 && cdm > 1.5) { o.e.classList.remove('ready'); void o.e.offsetWidth; o.e.classList.add('ready'); } o.cd = cd; }
      if (st !== o.st) { o.st = st; o.e.classList.toggle('short', short); o.e.classList.toggle('act', st.includes('a')); }
      if (TOUCH && touchBtns[s]) { touchBtns[s].style.setProperty('--cd', cd.toFixed(3)); touchBtns[s].classList.toggle('short', short); } }
    const S2 = g.stats || {}; HUD.querySelector('.k-nb').textContent = (S2.broken || 0).toLocaleString(); HUD.querySelector('.k-nm').textContent = (S2.mended || 0).toLocaleString();
    reticle(p); updCompass(); setQuest(false);
    // boss bar
    const nb = K.namazu && K.namazu.active ? { name: K.namazu.name, hp: K.namazu.hp, hpMax: K.namazu.hpMax } : g.boss || (g.actors || []).find(a => a && a.boss && !a.dead && a.hp > 0) || (boss && boss.show !== false && bossT > 0 ? boss : null);
    const bb = HUD.querySelector('.k-boss'); bossT -= dt; if (nb && nb.hp > 0) { bb.classList.add('on'); const nm = nb.name ? (typeof nb.name === 'string' ? nb.name : T(nb.name.en, nb.name.zh)) : T('Namazu', '鯰'); if (bb.dataset.n !== nm) { bb.dataset.n = nm; bb.querySelector('b').textContent = nm; } bb.querySelector('i').style.transform = `scaleX(${clamp(nb.hp / (nb.hpMax || 1), 0, 1).toFixed(3)})`; } else bb.classList.remove('on');
    // toasts and banner
    for (let i = toasts.length - 1; i >= 0; i--) { const t = toasts[i]; t.t -= dt; if (t.t < .5 && !t.out) { t.out = true; t.e.classList.add('out'); } if (t.t <= 0) { t.e.remove(); toasts.splice(i, 1); } }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) HUD.querySelector('.k-banner').classList.remove('on'); }
    siteCheck -= dt; if (siteCheck <= 0) { siteCheck = .5; const [k, d] = siteAt(p.p); if (k && d < .8 && curSite !== k) { curSite = k; U.banner(k); K.emit && K.emit('place', { id: k, ui: true }); } else if (curSite && (k !== curSite || d > 1)) curSite = null; }
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) HUD.querySelector('.k-flash').classList.remove('on'); }
    if (killT > 0) { killT -= dt; if (killT <= 0) { kills = 0; HUD.querySelector('.k-kpop').classList.remove('on'); } }
    if ((hp < .3 && !p.dead) !== lowV) { lowV = hp < .3 && !p.dead; HUD.querySelector('.k-lowv').classList.toggle('on', lowV); }
    const nbk = S2.broken || 0, nmd = S2.mended || 0; if (nbk > lastB) { bump('.k-nb'); if (nbk > 0) hintDone('brk'); } if (nmd > lastM) bump('.k-nm'); lastB = nbk; lastM = nmd;
    hints(dt, p); };
  let kills = 0, killT = 0, lowV = false, lastB = 0, lastM = 0, bumpT = {};
  const bump = sel => { const n = performance.now(); if (bumpT[sel] && n - bumpT[sel] < 400) return; bumpT[sel] = n; const e = HUD.querySelector(sel).parentNode; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  /* first-play hints: five, one at a time, each goes away when done (saved) */
  const HINTS = [
    ['move', ['Move with W A S D, Space to jump, Shift to sprint', '用 W A S D 移动，空格跳跃，Shift 冲刺'], ['Drag the left side to move, tap ⤒ to jump', '拖动左侧移动，点 ⤒ 跳跃']],
    ['atk', ['Click to use your craft', '点击鼠标左键使用你的手艺'], ['Tap the big button to use your craft', '点大按钮使用你的手艺']],
    ['pow', ['Q  E  R  F are your powers; they cost ember', 'Q E R F 是你的能力，会消耗烬'], ['The four round buttons are your powers', '四个圆按钮是你的能力']],
    ['brk', ['Break a post and the floor above will fall', '打断一根柱子，上面的楼板就会塌下来'], ['Break a post and the floor above will fall', '打断一根柱子，上面的楼板就会塌下来']],
    ['map', ['Press M for the map and click a place to travel', '按 M 打开地图，点一个地点即可前往'], ['Tap the map button to travel', '点地图按钮即可前往']]];
  let hintSeen = {}; try { hintSeen = JSON.parse(localStorage.getItem('kagari.hints') || '{}') || {}; } catch (e) {}
  let hintCur = null, hintT = 3, hintAge = 0, hintP0 = null;
  const hintDone = id => { if (hintSeen[id]) return; hintSeen[id] = 1; try { localStorage.setItem('kagari.hints', JSON.stringify(hintSeen)); } catch (e) {} if (hintCur && hintCur[0] === id) { hintCur = null; hintT = 1.2; if (HUD) HUD.querySelector('.k-fhint').classList.remove('on'); } };
  U.hintDone = hintDone; U.resetHints = () => { hintSeen = {}; try { localStorage.removeItem('kagari.hints'); } catch (e) {} };
  const hints = (dt, p) => { if (p.dead || K.game.mode !== 'play') return; if (!hintP0) hintP0 = p.p.slice(); if (!hintSeen.move && Math.hypot(p.p[0] - hintP0[0], p.p[2] - hintP0[2]) > 6) hintDone('move'); const B = I.btn || {}; if (B.lmb) hintDone('atk'); if (B.q || B.e || B.r || B.f) hintDone('pow');
    const e = HUD.querySelector('.k-fhint'); if (hintCur) { hintAge += dt; if (hintAge > 14) { e.classList.remove('on'); hintCur = null; hintT = 25; } return; }
    hintT -= dt; if (hintT > 0) return; const h = HINTS.find(h => !hintSeen[h[0]]); if (!h) { hintT = 1e9; return; } hintCur = h; hintAge = 0; const t = touch ? h[2] : h[1];
    e.innerHTML = `<small>${tx('Tip', '提示')}</small><span data-en="${esc(t[0])}" data-zh="${esc(t[1])}">${esc(T(t[0], t[1]))}</span>`; e.classList.add('on'); };

  // pause, settings, how to play, cards
  const buildPause = () => {
    PAUSE = scr('k-pause', 'k-veil', `<div class="k-panel k-sign" role="dialog" aria-labelledby="k-ph"><h2 id="k-ph">${tx('Paused', '暂停')}</h2><div class="k-gold-rule"></div><div class="k-col">
      <button class="k-btn pri" data-a="resume">${svg(GEN.play)}${tx('Resume', '继续')}<span class="k-kbd">Esc</span></button><button class="k-btn" data-a="map">${svg(GEN.map)}${tx('Map', '地图')}<span class="k-kbd">M</span></button>
      <button class="k-btn" data-a="fighter">${svg(GEN.people)}${tx('Change craftsman', '更换匠人')}</button><button class="k-btn" data-a="settings">${svg(GEN.gear)}${tx('Settings', '设置')}</button>
      <button class="k-btn" data-a="how">${svg(GEN.book)}${tx('How to play', '玩法说明')}</button><button class="k-btn" data-a="title">${svg(GEN.back)}${tx('Title screen', '回到标题')}</button></div></div>`);
    PAUSE.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); });
    const rng = (k, en, zh, min, max, step) => `<div class="k-row"><label for="k-s-${k}">${tx(en, zh)}</label><div class="k-ctl"><input type="range" id="k-s-${k}" data-k="${k}" min="${min}" max="${max}" step="${step}"><span class="k-val" data-v="${k}"></span></div></div>`;
    const chk = (k, en, zh) => `<input type="checkbox" id="k-s-${k}" data-k="${k}" ${ab(en, zh)}>`;
    SET = scr('k-settings', 'k-veil', `<div class="k-panel k-sign" role="dialog" aria-labelledby="k-sh"><h2 id="k-sh">${tx('Settings', '设置')}</h2><div class="k-gold-rule"></div>
      <div class="k-row"><span class="k-lab">${tx('Language', '语言')}</span><div class="k-ctl"><div class="k-seg"><button data-l="en" data-langbtn aria-pressed="false">English</button><button data-l="zh" data-langbtn aria-pressed="false">中文</button></div></div></div>
      <div class="k-row"><span class="k-lab">${tx('Picture quality', '画质')}</span><div class="k-ctl"><div class="k-seg" data-seg="q">${[['Low', '低'], ['Medium', '中'], ['High', '高'], ['Ultra', '极高']].map((n, i) => `<button data-q="${i}" aria-pressed="false">${tx(n[0], n[1])}</button>`).join('')}</div></div></div>
      <div class="k-row"><label for="k-s-time">${tx('Time of day', '时间')}</label><div class="k-ctl"><input type="range" id="k-s-time" data-k="time" min="0" max="24" step=".25"><span class="k-val" data-v="time"></span></div></div>
      <div class="k-row"><label for="k-s-freeze">${tx('Freeze time', '冻结时间')}</label><div class="k-ctl">${chk('freeze', 'Freeze time', '冻结时间')}</div></div>
      ${rng('sfx', 'Sound volume', '音效音量', 0, 1, .05)}${rng('music', 'Music volume', '音乐音量', 0, 1, .05)}${rng('sens', 'Mouse speed', '鼠标速度', .3, 2.5, .05)}
      <div class="k-row"><label for="k-s-invert">${tx('Invert look up/down', '反转上下视角')}</label><div class="k-ctl">${chk('invert', 'Invert look up/down', '反转上下视角')}</div></div>
      ${rng('fov', 'Field of view', '视野', .8, 1.3, .01)}${rng('shake', 'Screen shake', '画面震动', 0, 1, .05)}
      <div class="k-col"><button class="k-btn pri" data-a="back">${svg(GEN.back)}${tx('Done', '完成')}<span class="k-kbd">Esc</span></button></div></div>`);
    SET.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-l],[data-q]'); if (!b) return; if (b.dataset.l) { U.setLang(b.dataset.l); snd('ui_move'); } else if (b.dataset.q) { ST.q = +b.dataset.q; applyQ(); save(); syncSettings(); snd('ui_move'); } else act(b.dataset.a); });
    SET.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; const v = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      if (k === 'time') { if (K.game) K.game.time = v; } else { ST[k] = v; apply(); save(); } syncSettings(); });
    const kb = (keys, en, zh) => `<dt>${keys.map(k => `<span class="k-kbd">${k}</span>`).join('')}</dt><dd>${tx(en, zh)}</dd>`;
    HOW = scr('k-how', 'k-veil', `<div class="k-panel k-sign wide" role="dialog" aria-labelledby="k-hh"><h2 id="k-hh">${tx('How to play', '玩法说明')}</h2><div class="k-gold-rule"></div>
      <p>${tx('Kagari keeps one great fire, and every town keeps a fire basket. Moth Clan raiders want them dark, and something huge sleeps under the crater lake. Pick a craftsman, explore the whole country at real scale, and use your craft: everything you see can be broken, burned, flooded, lifted, thrown and mended.', '篝之国守着一团大火，每座城镇都守着一座篝火。蛾众的袭击者想让它们熄灭，而火山湖底还沉睡着一个庞然大物。选一位匠人，以真实比例走遍整个国度，用你的手艺：眼前的一切都能被打碎、点燃、淹没、举起、扔出，也能被修好。')}</p>
      <div class="k-how"><div><h3>${tx('Move', '移动')}</h3><dl>${kb(['W', 'A', 'S', 'D'], 'Run', '奔跑')}${kb(['Space'], 'Jump; again in the air to jump twice', '跳跃；空中再按一次二段跳')}${kb(['Shift'], 'Sprint, run up walls', '冲刺，可跑上墙')}${kb(['C'], 'Roll', '翻滚')}${kb(['Mouse'], 'Look (click to capture)', '转视角（点击锁定鼠标）')}${kb(['Wheel'], 'Camera distance', '镜头远近')}</dl></div>
      <div><h3>${tx('Craft', '技艺')}</h3><dl>${kb(['LMB'], 'Basic move', '基础招式')}${kb(['Q', 'E', 'R'], 'Crafts: cost ember, then cool down', '技艺：消耗烬，之后冷却')}${kb(['F'], 'Great craft, needs a full ember bar', '绝技：需要满格的烬')}${kb(['RMB'], 'Aim closely', '精确瞄准')}${kb(['1', '–', '6'], 'Switch craftsman', '切换匠人')}</dl></div>
      <div><h3>${tx('World', '世界')}</h3><dl>${kb(['M'], 'Map: click a place to travel', '地图：点击地点即可前往')}${kb(['T'], 'Move time forward', '时间前进')}${kb(['Esc'], 'Pause and settings', '暂停与设置')}</dl></div>
      <div><h3>${tx('Touch', '触屏')}</h3><p>${tx('Left thumb: move. Right side: drag to look. Round buttons: crafts, jump, roll and sprint.', '左手拇指：移动。右侧：拖动转视角。圆形按钮：技艺、跳跃、翻滚、冲刺。')}</p>
      <p>${tx('Buildings stand on real posts and beams: cut what holds them and they fall. The reticle glows when what you aim at can be lifted or cut.', '房屋立在真实的柱与梁上：切断支撑，它就会倒。准星发亮时，表示瞄准的东西能被举起或切开。')}</p></div></div>
      <div class="k-col"><button class="k-btn pri" data-a="back">${svg(GEN.back)}${tx('Back', '返回')}<span class="k-kbd">Esc</span></button></div></div>`);
    HOW.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); });
    DEF_C = scr('k-defeat', 'k-veil', `<div class="k-card k-slip" role="alertdialog" aria-labelledby="k-dh"><div class="k-cbig" aria-hidden="true">烬</div><h2 id="k-dh">${tx('The fire gutters', '火将熄')}</h2>
      <p>${tx('You fell, but embers keep their heat. Rise and take up your craft again.', '你倒下了，但余烬仍有温度。起身，再拾起你的手艺。')}</p><button class="k-btn pri" data-a="rise">${svg(GEN.fire)}${tx('Rise again', '重新站起')}</button></div>`);
    DEF_C.addEventListener('click', e => { if (e.target.closest('[data-a=rise]')) rise(); });
    WIN_C = scr('k-victory', 'k-veil', `<div class="k-card k-sign" role="alertdialog" aria-labelledby="k-vh"><div class="k-cbig" style="color:var(--lamp)" aria-hidden="true">篝</div><h2 id="k-vh" style="color:var(--gold2)">${tx('Every fire burns', '篝火尽燃')}</h2>
      <p>${tx('The nine fire baskets are lit and the earth is still. Kagari sleeps safe tonight.', '九座篝火尽数点燃，大地归于平静。今夜篝之国安然入睡。')}</p><div class="k-cstats"></div><button class="k-btn pri" data-a="win-ok">${svg(GEN.play)}${tx('Keep exploring', '继续探索')}</button></div>`);
    WIN_C.addEventListener('click', e => { if (e.target.closest('[data-a=win-ok]')) { won = 'seen'; snd('ui_ok'); show(); } });
  };
  let won = false;
  const rise = () => { const p = K.game.player; if (!p) return; p.hp = p.hpMax || 100; p.ki = Math.max(p.ki || 0, 30); p.dead = false; p.v = [0, 0, 0]; if (p.rig && p.rig.play) try { p.rig.play('rise', { dur: 1 }); } catch (e) {} K.emit && K.emit('respawn', { a: p }); snd('rebuild'); show(); };
  const applyQ = () => { if (ST.q === null || ST.q === undefined) return; try { K.gfx && K.gfx.quality && K.gfx.quality(ST.q); } catch (e) {} try { K.world && K.world.quality && K.world.quality(ST.q); } catch (e) {} };
  const apply = () => { if (K.audio && K.audio.setVol) K.audio.setVol({ sfx: ST.sfx, music: ST.music, amb: ST.sfx * .85 });
    if (K.input) K.input.sens = .0025 * ST.sens; if (K.game) K.game.timeRate = ST.freeze ? 0 : (U.rate0 ?? 1 / 60); };
  const syncSettings = () => { if (!SET) return; const g = K.game || {}; SET.querySelectorAll('input[data-k]').forEach(i => { const k = i.dataset.k, v = k === 'time' ? g.time : ST[k]; if (i.type === 'checkbox') i.checked = !!v; else if (document.activeElement !== i) i.value = v;
      if (i.type === 'range') i.style.setProperty('--f', ((+i.value - +i.min) / (+i.max - +i.min) * 100).toFixed(1) + '%'); });
    const fmt = { time: v => { const h = Math.floor(v) % 24, m = Math.round((v - Math.floor(v)) * 60); return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }, sfx: v => Math.round(v * 100) + '%', music: v => Math.round(v * 100) + '%', sens: v => v.toFixed(2) + '×', fov: v => Math.round(62 * v) + '°', shake: v => Math.round(v * 100) + '%' };
    SET.querySelectorAll('[data-v]').forEach(e => { const k = e.dataset.v, v = k === 'time' ? g.time || 0 : ST[k]; e.textContent = fmt[k] ? fmt[k](+v) : v; });
    const q = ST.q ?? (K.flags && K.flags.q) ?? ((navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1); SET.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.q === q))); };

  /* ---------- map: painted from K.land, sites are buttons ---------- */
  const MW = 400, MH = 424, WB = K.WORLD || { x0: -1000, x1: 1000, z0: -1000, z1: 1120 };
  const m2p = (x, z) => [(x - WB.x0) / (WB.x1 - WB.x0), (z - WB.z0) / (WB.z1 - WB.z0)];
  const TRAVEL = { hiwa: [72, 214], castle: [430, -140], shrine: [-352, -170], temple: [-140, -584], thatch: [430, 260], yumoto: [-400, 128], bamboo: [200, 600], cedars: [-310, 650], volcano: [610, -500], harbor: [70, 820] };
  let mapImg = null, mapRow = 0, mapH = null, mapCv, mapOv, mapReq = false;
  const buildMap = () => {
    MAP = scr('k-map', '', `<div class="k-mapbox k-sign" role="dialog" aria-labelledby="k-mh"><div class="k-maphead"><h2 id="k-mh">${tx('Map of Kagari', '篝之国全图')}</h2><p>${tx('Choose a place to travel there', '选择一个地点即可前往')}</p>
      <button class="k-btn" data-a="close">${tx('Close', '关闭')}<span class="k-kbd">M</span></button></div><div class="k-mapwrap"><canvas width="${MW}" height="${MH}"></canvas><canvas class="k-mov" width="${MW * 2}" height="${MH * 2}"></canvas><div class="k-mspin">${tx('Surveying the land…', '正在测绘…')}</div></div>
      <div class="k-mlegend"><span><b style="background:#8a4a2a"></b>${tx('Road', '道路')}</span><span><b style="background:#3f6684"></b>${tx('River and lake', '河与湖')}</span><span>${svg(GEN.fire, 2).replace('<svg', '<svg style="width:15px;height:15px;color:#c0501c"')}${tx('Fire basket', '篝火')}</span><span><b style="background:#e8a33a;height:8px;width:8px;border-radius:50%"></b>${tx('You', '你')}</span></div></div>`);
    [mapCv, mapOv] = MAP.querySelectorAll('canvas'); const wrap = MAP.querySelector('.k-mapwrap');
    for (const k in (K.SITES || {})) { const s = K.SITES[k], [u, v] = m2p(s.x, s.z), b = el('button', 'k-msite', `<i>${esc(s.zh[0])}</i><span data-en="${esc(s.en.replace(/^The /, ''))}" data-zh="${esc(s.zh)}">${esc(T(s.en.replace(/^The /, ''), s.zh))}</span>`); b.dataset.site = k; b.style.left = (u * 100) + '%'; b.style.top = (v * 100) + '%'; b.setAttribute('aria-label', T('Travel to ', '前往') + T(s.en, s.zh)); wrap.appendChild(b); }
    const me = el('div', 'k-mme', svg(P('M12 2l6 18-6-4-6 4z'), 1.6)); me.style.cssText = 'position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;color:#7a1d12;fill:#e8a33a;pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))'; me.querySelector('svg').setAttribute('fill', '#f0b040'); wrap.appendChild(me);
    MAP.addEventListener('click', e => { const s = e.target.closest('[data-site]'); if (s) { U.travel(s.dataset.site); return; } if (e.target.closest('[data-a=close]')) { snd('ui_back'); K.setMode && K.setMode(K.game.player ? 'play' : 'title'); } });
  };
  U.travel = id => { const t = TRAVEL[id] || (K.SITES[id] ? [K.SITES[id].x, K.SITES[id].z] : null); if (!t) return; snd('ui_ok');
    if (window.KG && KG.warp) KG.warp(t[0], null, t[1]); else if (K.game.player) { K.game.player.p = [t[0], 0, t[1]]; K.game.player.needGround = true; }
    curSite = null; if (K.setMode) K.setMode(K.game.player ? 'play' : 'title'); setTimeout(() => U.banner(id), 600); };
  U.toggleMap = () => { const g = K.game; if (!K.setMode) return; if (g.mode === 'map') K.setMode(g.player ? 'play' : 'title'); else if (g.mode === 'play' || g.mode === 'pause') K.setMode('map'); snd('ui_move'); };
  // colour ramp and hill shading, a few rows per frame within a time budget
  const ramp = h => { const st = [[30, [196, 200, 160]], [70, [204, 205, 158]], [100, [214, 204, 156]], [140, [206, 186, 140]], [190, [184, 160, 124]], [250, [160, 142, 120]], [300, [196, 188, 178]], [340, [240, 236, 228]]];
    if (h <= st[0][0]) return st[0][1]; for (let i = 1; i < st.length; i++) if (h < st[i][0]) { const a = st[i - 1], b = st[i], t = (h - a[0]) / (b[0] - a[0]); return [0, 1, 2].map(k => a[1][k] + (b[1][k] - a[1][k]) * t); } return st[st.length - 1][1]; };
  const paintMap = budget => { if (!mapCv || mapRow >= MH || !K.land) return; const t0 = performance.now(), cx = mapCv.getContext('2d'); if (!mapImg) { mapImg = cx.createImageData(MW, MH); mapH = new Float32Array(MW * MH); }
    const o = {}, D = mapImg.data, sx = (WB.x1 - WB.x0) / MW, sz = (WB.z1 - WB.z0) / MH;
    while (mapRow < MH && performance.now() - t0 < budget) { const z = WB.z0 + (mapRow + .5) * sz, r = mapRow;
      for (let c = 0; c < MW; c++) { const x = WB.x0 + (c + .5) * sx; let h = 0, wt = -999, lava = false; try { K.land(x, z, o); h = o.h; wt = o.w; lava = o.lava; } catch (e) {} mapH[r * MW + c] = h;
        const i = (r * MW + c) * 4; let col; if (wt > h + .2) { const dep = clamp((wt - h) / 8, 0, 1); col = lava ? [214, 80, 38] : [116 - 50 * dep, 146 - 44 * dep, 160 - 26 * dep]; } else col = ramp(h);
        const hN = r > 0 ? mapH[(r - 1) * MW + c] : h, hW = c > 0 ? mapH[r * MW + c - 1] : h, sh = clamp(1 + ((hW - h) + (hN - h)) * .045, .62, 1.22), contour = r > 0 && Math.floor(h / 25) !== Math.floor(hN / 25) || c > 0 && Math.floor(h / 25) !== Math.floor(hW / 25);
        const paper = .94 + .06 * ((Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1 + 1) % 1, k = (wt > h + .2 ? 1 : sh) * paper * (contour && !(wt > h + .2) ? .86 : 1);
        D[i] = clamp(col[0] * k, 0, 255); D[i + 1] = clamp(col[1] * k, 0, 255); D[i + 2] = clamp(col[2] * k, 0, 255); D[i + 3] = 255; }
      mapRow++; }
    cx.putImageData(mapImg, 0, 0, 0, 0, MW, mapRow); if (mapRow >= MH) { const sp = MAP.querySelector('.k-mspin'); if (sp) sp.remove(); drawMapOverlay(); } };
  const drawMapOverlay = () => { const c = mapOv.getContext('2d'), W = mapOv.width, H = mapOv.height, X = x => (x - WB.x0) / (WB.x1 - WB.x0) * W, Z = z => (z - WB.z0) / (WB.z1 - WB.z0) * H, s = W / (WB.x1 - WB.x0);
    c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
    if (K.RIVER) { c.strokeStyle = 'rgba(52,92,124,.85)'; for (let i = 0; i + 1 < K.RIVER.length; i++) { if (i === 9) continue; const a = K.RIVER[i], b = K.RIVER[i + 1]; c.lineWidth = Math.max(1.6, (a[3] + b[3]) * s); c.beginPath(); c.moveTo(X(a[0]), Z(a[1])); c.lineTo(X(b[0]), Z(b[1])); c.stroke(); } }
    if (K.ROADS) for (const R of K.ROADS) { const pts = R.pts || R.p; c.setLineDash([5, 3]); c.strokeStyle = 'rgba(128,62,34,.9)'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.stroke(); c.setLineDash([]); }
    let B = []; try { B = K.BEACONS || []; } catch (e) {} for (const b of B) { const x = X(b.x), y = Z(b.z); c.fillStyle = b.lit ? '#ff9a2a' : '#5a3a26'; c.strokeStyle = '#2a1a10'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.lineTo(x + 3, y + 5); c.lineTo(x - 3, y + 5); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = b.lit ? '#ffcf5a' : '#c0501c'; c.beginPath(); c.moveTo(x, y - 10); c.quadraticCurveTo(x + 6, y - 3, x, y - 1); c.quadraticCurveTo(x - 6, y - 3, x, y - 10); c.fill(); }
    // compass rose in the corner
    c.save(); c.translate(W - 46, 50); c.strokeStyle = '#4a2c1a'; c.fillStyle = '#4a2c1a'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, -30); c.lineTo(5, 0); c.lineTo(0, 30); c.lineTo(-5, 0); c.closePath(); c.fill(); c.font = '700 16px "Noto Serif SC",serif'; c.textAlign = 'center'; c.fillText(T('N', '北'), 0, -36); c.restore(); };
  const updMap = () => { paintMap(mapReq ? 10 : 3); const p = K.game.player, cam = K.cam, pos = p ? p.p : cam && cam.p; if (!pos) return; const me = MAP.querySelector('.k-mme'), [u, v] = m2p(pos[0], pos[2]);
    me.style.left = (u * 100) + '%'; me.style.top = (v * 100) + '%'; const yaw = cam ? cam.yaw : 0; me.style.transform = `rotate(${(Math.PI - yaw) * 180 / Math.PI}deg)`;
    if (!MAP.dataset.here || MAP.dataset.here !== curSite) { MAP.dataset.here = curSite || ''; MAP.querySelectorAll('.k-msite').forEach(b => b.classList.toggle('here', b.dataset.site === curSite)); } };

  /* ---------- touch controls ---------- */
  const touchBtns = {}; let stick = null;
  const TB = [['lmb', 0, 0, 78, 'big'], ['q', -104, 8, 58], ['e', -90, 66, 58], ['r', -48, 108, 58], ['f', 12, 120, 62], ['jump', -190, 0, 64], ['roll', -186, 80, 50, 'sm'], ['sprint', null, null, 50, 'sm']];
  const buildTouch = () => {
    TOUCH = el('div'); TOUCH.id = 'k-touch'; root.appendChild(TOUCH);
    TOUCH.innerHTML = `<div class="k-tz k-lookz"></div><div class="k-tz k-stickz"><div class="k-stick"><i></i></div></div>`;
    const top = (n, ic, x) => { const b = el('button', 'k-tb sm', svg(ic)); b.dataset.n = n; b.style.cssText = `top:calc(${n === 'map' ? 60 : 60}px + var(--safeT));right:calc(${x}px + var(--safeR))`; b.setAttribute('aria-label', n); TOUCH.appendChild(b); };
    for (const [n, , , , cls] of TB) { const b = el('button', 'k-tb ' + (cls || ''), ''); b.dataset.n = n; TOUCH.appendChild(b); touchBtns[n] = b; }
    top('pause', GEN.pause, 12); top('map', GEN.map, 66);
    TOUCH.querySelectorAll('.k-tb').forEach(b => { const n = b.dataset.n; const dn = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} b.classList.add('down'); I.press(n, true); };
      const up = e => { if (!b.classList.contains('down')) return; b.classList.remove('down'); I.press(n, false); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up); });
    const sz = TOUCH.querySelector('.k-stickz'), st = TOUCH.querySelector('.k-stick'), knob = st.querySelector('i');
    sz.addEventListener('pointerdown', e => { e.preventDefault(); if (stick) return; try { sz.setPointerCapture(e.pointerId); } catch (x) {} const r = TOUCH.getBoundingClientRect(); stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; st.style.left = (e.clientX - r.left) + 'px'; st.style.top = (e.clientY - r.top) + 'px'; st.style.opacity = 1; });
    sz.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; const R = 48 * tsc; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; I.mx = dx / R; I.mz = -dy / R; I.touch = true; });
    const end = e => { if (!stick || e.pointerId !== stick.id) return; stick = null; I.mx = I.mz = 0; knob.style.transform = ''; st.style.left = st.style.top = ''; st.style.opacity = ''; };
    sz.addEventListener('pointerup', end); sz.addEventListener('pointercancel', end);
    const lz = TOUCH.querySelector('.k-lookz'); let look = null;
    lz.addEventListener('pointerdown', e => { e.preventDefault(); if (look) return; try { lz.setPointerCapture(e.pointerId); } catch (x) {} look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    lz.addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; I.look((e.clientX - look.x) * 1.5, (e.clientY - look.y) * 1.5); look.x = e.clientX; look.y = e.clientY; });
    const lend = e => { if (look && e.pointerId === look.id) look = null; }; lz.addEventListener('pointerup', lend); lz.addEventListener('pointercancel', lend);
    layoutTouch(); addEventListener('resize', layoutTouch); };
  let tsc = 1;
  const layoutTouch = () => { if (!TOUCH) return; const w = innerWidth, h = innerHeight; tsc = clamp(Math.min(w / 640, h / 400), .7, 1.15); const p = K.game && K.game.player, fid = p ? p.fighter : 'kiln';
    const cx = 34 + 39 * tsc, cy = 30 + 39 * tsc;   // centre of the big button from the bottom-right corner
    for (const [n, x, y, s] of TB) { const b = touchBtns[n]; if (!b) continue; const S2 = s * tsc; let r, bo; if (x === null) { b.style.left = `calc(${(40 * tsc).toFixed(0)}px + var(--safeL))`; b.style.right = ''; bo = cy + 150 * tsc; b.style.bottom = `calc(${bo.toFixed(0)}px + var(--safeB))`; }
      else { r = cx - x * tsc - S2 / 2; bo = cy + y * tsc - S2 / 2; b.style.right = `calc(${r.toFixed(0)}px + var(--safeR))`; b.style.bottom = `calc(${bo.toFixed(0)}px + var(--safeB))`; }
      b.style.width = b.style.height = S2.toFixed(0) + 'px';
      const ic = SLOTS.includes(n) ? icon(fid, n) : svg(GEN[n] || GEN.fire); if (b.dataset.ic !== fid + n) { b.dataset.ic = fid + n; b.innerHTML = ic + (SLOTS.includes(n) ? '<div class="k-cd"></div>' : ''); b.setAttribute('aria-label', n); } } };
  const setTouch = on => { if (touch === on) return; touch = on; document.body.classList.toggle('k-touch', on); if (on && !TOUCH) buildTouch(); if (!on && K.input) { K.input.touch = false; } };

  /* ---------- which screen shows ---------- */
  let lastMode = null;
  const show = () => { const g = K.game || {}, m = g.mode, p = g.player, dead = !!(p && p.dead && m === 'play');
    const on = (e, b) => { if (!e) return; const was = e.classList.contains('on'); e.classList.toggle('on', !!b); if (b && !was && e !== HUD) { const f = e.querySelector('.k-ftab[aria-selected=true]') || e.querySelector('button.pri,button'); if (f && !touch) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (x) {} }, 30); } };
    on(TITLE, m === 'title' && !sheet); on(SEL, m === 'select'); on(HUD, (m === 'play' || m === 'pause') && !!p); on(PAUSE, m === 'pause' && !sheet); on(MAP, m === 'map');
    on(SET, sheet === 'settings'); on(HOW, sheet === 'how'); on(DEF_C, dead); on(WIN_C, won === true && m === 'play' && !dead);
    if (TOUCH) TOUCH.classList.toggle('on', touch && m === 'play' && !dead); };
  const onMode = m => { if (m === lastMode) return; const prev = lastMode; lastMode = m; if (m !== 'title' && m !== 'pause') sheet = null;
    if (m === 'select') { const ids = fids(), cur = K.game.fighter || (K.game.player && K.game.player.fighter); selIdx = Math.max(0, ids.indexOf(cur)); pickF(selIdx, true); }
    if (m === 'map') { mapReq = true; } if (m === 'play' && prev !== 'pause' && prev !== 'map') { buildHudSlots(true); setQuest(true); }
    try { K.audio && K.audio.music && (m === 'title' || m === 'select') && K.audio.music('auto'); } catch (e) {}
    show(); };

  /* ---------- keys the interface owns (capture phase, before the player's handler) ---------- */
  const onKey = e => { const g = K.game; if (!g) return; const c = e.code, m = g.mode, inField = e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
    if (/^(Key[WASD]|Arrow)/.test(c) && m === 'play') setTouch(false);
    if (c === 'Escape') { if (sheet) { closeSheet(); snd('ui_back'); e.stopImmediatePropagation(); e.preventDefault(); return; } if (m === 'map') { U.toggleMap(); e.stopImmediatePropagation(); return; } if (m === 'select') { snd('ui_back'); K.setMode(g.player ? 'pause' : 'title'); e.stopImmediatePropagation(); return; } if (won === true) { won = 'seen'; show(); e.stopImmediatePropagation(); return; } return; }
    if (c === 'KeyM' && !e.repeat && (m === 'play' || m === 'map' || m === 'pause') && !inField) { U.toggleMap(); e.preventDefault(); return; }
    if (m === 'select' && !inField) { const ids = fids();
      if (c === 'ArrowRight' || c === 'ArrowDown') { pickF(selIdx + 1); e.preventDefault(); } else if (c === 'ArrowLeft' || c === 'ArrowUp') { pickF(selIdx - 1); e.preventDefault(); }
      else if (/^Digit[1-9]$/.test(c) && +c.slice(5) <= ids.length) { pickF(+c.slice(5) - 1); } else if ((c === 'Enter' || c === 'NumpadEnter') && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('k-ftab'))) { snd('ui_ok'); begin(); e.preventDefault(); } return; }
    if (m === 'title' && !sheet && (c === 'Enter' || c === 'NumpadEnter') && !(e.target && e.target.tagName === 'BUTTON')) { act('play'); e.preventDefault(); }
    if (DEF_C && DEF_C.classList.contains('on') && (c === 'Enter' || c === 'Space') && !(e.target && e.target.tagName === 'BUTTON')) { rise(); e.preventDefault(); } };

  /* ---------- init and update ---------- */
  U.ready = false;
  U.init = () => {
    if (built) return; built = true; const g = K.game || (K.game = { mode: 'title', lang: 'en', stats: {} }); document.documentElement.lang = g.lang === 'zh' ? 'zh-CN' : 'en';
    U.rate0 = g.timeRate || 1 / 60; buildTitle(); buildSelect(); buildHud(); buildPause(); buildMap(); root.appendChild(LOAD);
    if (ST.rmotion || matchMedia('(prefers-reduced-motion: reduce)').matches) { ST.shake = Math.min(ST.shake, .35); }
    applyQ(); apply(); relang(); U.setLang(g.lang); renderSelect();
    // renderer hooks for field of view and screen shake (wrap, do not change the renderer)
    if (K.gfx && typeof K.gfx.render === 'function' && !K.gfx.render.kui) { const r0 = K.gfx.render; K.gfx.render = function (cam, dt) { const f = cam.fov; if (ST.fov !== 1 && K.game.mode === 'play') cam.fov = f * ST.fov; try { return r0.call(this, cam, dt); } finally { cam.fov = f; } }; K.gfx.render.kui = true; }
    if (K.gfx && typeof K.gfx.shake === 'function' && !K.gfx.shake.kui) { const s0 = K.gfx.shake; K.gfx.shake = function (s, t) { if (ST.shake <= 0) return; return s0.call(this, s * ST.shake, t); }; K.gfx.shake.kui = true; }
    addEventListener('keydown', onKey, true);
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(true); }, true);
    try { if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) setTouch(true); } catch (e) {}
    K.on('toast', d => d && U.toast(d.en, d.zh));
    K.on('place', d => { if (d && !d.ui && d.id && d.id !== curSite) { curSite = d.id; U.banner(d.id); } });
    K.on('boss', d => { if (!d) return; boss = d; bossT = d.show === false ? 0 : 8; });
    K.on('hurt', d => { if (!d || !K.game || d.a !== K.game.player || !HUD) return; const fl = HUD.querySelector('.k-flash'), p = d.a, cam = K.cam; let hx = 50, hy = 50;
      if (d.at && p.p && cam) { let r = Math.atan2(d.at[0] - p.p[0], d.at[2] - p.p[2]) - cam.yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); if (Math.hypot(d.at[0] - p.p[0], d.at[2] - p.p[2]) > .3) { const sx = -Math.sin(r), sy = -Math.cos(r), k = 1 / Math.max(Math.abs(sx), Math.abs(sy)); hx = 50 + sx * k * 50; hy = 50 + sy * k * 50; } }
      fl.style.setProperty('--hx', hx.toFixed(1) + '%'); fl.style.setProperty('--hy', hy.toFixed(1) + '%'); fl.style.setProperty('--ha', clamp(.45 + (d.amount || 5) / 30, .45, 1).toFixed(2)); fl.classList.add('on'); flashT = .16; });
    K.on('kill', d => { const p = K.game && K.game.player; if (!d || !d.a || !p || d.a === p || d.a.team === p.team || !HUD) return; kills++; const e = HUD.querySelector('.k-kpop'); e.textContent = T('Felled', '击倒') + (kills > 1 ? ' ×' + kills : ''); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); killT = 2.2; });
    K.on('cast', d => { if (d && K.game && d.a === K.game.player) hintDone(d.slot === 'lmb' ? 'atk' : 'pow'); });
    K.on('denied', d => { if (!d || !slotEls[d.slot] || !slotEls[d.slot].e) return; const e = slotEls[d.slot].e; e.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches && e.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220 });
      const w = String(d.why || d.reason || ''); if (w === 'ki' || /energy|ember|cost/.test(w)) U.toast('Not enough ember', '烬不够', { t: 1.6 }); else if (/cd|cool|wait/.test(w)) U.toast('Not ready yet', '还没准备好', { t: 1.4 }); else if (/grab|none|target|nothing|lift/.test(w)) U.toast('Nothing to grab here', '这里没有可抓取的东西', { t: 1.6 }); else U.toast('Cannot do that now', '现在做不到', { t: 1.4 }); });
    K.on('quest', d => { setQuest(true); if (d && (d.won || d.victory || d.done === true)) { won = true; show(); } });
    K.on('victory', () => { won = true; show(); });
    K.on('mode', d => d && onMode(d.to));
    for (const t of pendingToasts.splice(0)) U.toast(t[0], t[1]);
    U.ready = true; onMode(g.mode); show();
  };
  let mapIdle = 0;
  U.update = dt => {
    if (!built) return; const g = K.game; if (!g) return; if (g.mode !== lastMode) onMode(g.mode);
    if (!loadDone) loadTick(dt);
    if (g.mode === 'play' || g.mode === 'pause') { try { updHud(dt); } catch (e) { K.err && K.err('ui.hud', e); } }
    if (g.mode === 'map') { updMap(); hintDone('map'); } else if (g.mode === 'title' && K.world && K.world.ready && (mapIdle += dt) > 8) paintMap(2);
    const p = g.player, dead = !!(p && p.dead && g.mode === 'play'); if (DEF_C && DEF_C.classList.contains('on') !== dead) show();
    if (WIN_C) { const st = g.stats || {}; if (won === true && !WIN_C.classList.contains('on')) { WIN_C.querySelector('.k-cstats').innerHTML = `<span>${svg(GEN.broken, 1.6).replace('<svg', '<svg style="width:15px;vertical-align:-2px"')} ${(st.broken || 0).toLocaleString()}</span><span>${svg(GEN.mended, 1.6).replace('<svg', '<svg style="width:15px;vertical-align:-2px;color:#d8b46a"')} ${(st.mended || 0).toLocaleString()}</span>`; show(); } }
    if (sheet === 'settings' && SET) { const t = SET.querySelector('#k-s-time'); if (t && document.activeElement !== t && Math.abs(+t.value - g.time) > .2) syncSettings(); }
    if (touch && TOUCH) { const on = g.mode === 'play' && !dead; if (TOUCH.classList.contains('on') !== on) show(); if (on && K.input) K.input.touch = true; }
    try { K.audio && K.audio.update && K.audio.update(dt); } catch (e) { K.err && K.err('audio.update', e); }
  };
}
