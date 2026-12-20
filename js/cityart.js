'use strict';
/* Skyline Empire - pixel art for the land plots: for-sale lot, construction site, City Park, Shop Row.
   Everything is drawn with fillRect like the rest of the game. Coordinates: px = screen x of the plot's left edge,
   y0 = screen y of the ground line (top of the sidewalk). Things stand on y0. */
(function (SE) {
  var art = SE.art, ca = SE.cityArt = {};
  var ctx, T = 0, NIGHT = 0;
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function A(a) { ctx.globalAlpha = a; }
  function hash(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* ---------- visitors (people walking around a plot) ---------- */
  var crowd = {};   // id -> [{look,x,tx,state,timer,goal,dir}]
  function goalsFor(id, lv) {
    if (id === 'R1') {
      var g = [{ x: 14, p: 'walk' }, { x: 60, p: 'walk' }, { x: 110, p: 'walk' }, { x: 160, p: 'walk' }, { x: 34, p: 'sit', stay: 1 }];
      if (lv >= 2) { g.push({ x: 130, p: 'sit', stay: 1 }); g.push({ x: 78, p: 'stand' }); g.push({ x: 98, p: 'stand' }); }
      if (lv >= 3) { g.push({ x: 136, p: 'play', stay: 1 }); g.push({ x: 148, p: 'play', stay: 1 }); g.push({ x: 156, p: 'play', stay: 1 }); }
      if (lv >= 4) { g.push({ x: 26, p: 'sit', stay: 1 }); g.push({ x: 40, p: 'sit', stay: 1 }); }
      if (lv >= 1) g.push({ x: 90, p: 'run' });
      return g;
    }
    return [{ x: 20, p: 'walk' }, { x: 48, p: 'stand' }, { x: 74, p: 'stand' }, { x: 104, p: 'walk' }, { x: 132, p: 'stand' }, { x: 160, p: 'walk' }];
  }
  function stepCrowd(id, lv, want, dt) {
    var list = crowd[id] = crowd[id] || [], goals = goalsFor(id, lv);
    while (list.length < want) {
      var gx = goals[(Math.random() * goals.length) | 0];
      list.push({ look: art.newLook(id === 'L1' ? null : (Math.random() < 0.25 ? 'sport' : null)), x: 8 + Math.random() * 160, tx: gx.x, g: gx, state: 'walk', timer: 0, dir: 1, ph: Math.random() * 6 });
    }
    while (list.length > want) list.pop();
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.state === 'walk') {
        var dx = p.tx - p.x, sp = (p.g.p === 'run' ? 17 : 9) * dt;
        if (Math.abs(dx) <= sp) { p.x = p.tx; p.state = 'act'; p.timer = p.g.stay ? 6 + Math.random() * 10 : 2 + Math.random() * 5; if (p.g.p === 'sit') p.dir = p.x < 88 ? 1 : -1; }
        else { p.x += Math.sign(dx) * sp; p.dir = dx > 0 ? 1 : -1; }
      } else {
        p.timer -= dt;
        if (p.timer <= 0) { var g = goals[(Math.random() * goals.length) | 0]; p.g = g; p.tx = g.x + (g.p === 'walk' || g.p === 'run' ? (Math.random() * 10 - 5) : 0); p.state = 'walk'; }
      }
    }
    return list;
  }
  function drawCrowd(list, px, feetY, id) {
    for (var i = 0; i < list.length; i++) {
      var p = list[i], pose = p.state === 'walk' ? (p.g.p === 'run' ? 'run' : 'walk') : (p.g.p === 'walk' || p.g.p === 'run' ? 'stand' : p.g.p);
      art.person(ctx, px + p.x, feetY, p.look, T + p.ph, p.dir, pose);
    }
  }

  /* ---------- small pieces ---------- */
  function tree(x, y0, h, kind, sway) {
    // trunk
    R(x - 1, y0 - h * 0.45, 3, h * 0.45, '#5a3920'); R(x, y0 - h * 0.45, 1, h * 0.45, '#7a5030');
    var top = y0 - h, w = 6 + (h >> 2), sx = Math.round(sway);
    var dark = kind === 'blossom' ? '#d9689a' : '#23803f', mid = kind === 'blossom' ? '#f08cb4' : '#2fa84f', lite = kind === 'blossom' ? '#ffc2da' : '#58d476';
    var rows = [[0.55, 0.0], [0.8, 0.12], [1.0, 0.26], [1.0, 0.40], [0.85, 0.54], [0.6, 0.66]];
    for (var i = 0; i < rows.length; i++) {
      var rw = Math.round(w * rows[i][0]), ry = top + Math.round(h * 0.55 * rows[i][1] / 0.66 * 0.66);
      R(x - (rw >> 1) + sx, ry, rw, Math.max(2, (h >> 3) + 1), mid);
      R(x - (rw >> 1) + sx, ry + Math.max(1, (h >> 3)), rw, 1, dark);
      R(x - (rw >> 1) + 1 + sx, ry, Math.max(1, rw >> 2), 1, lite);
    }
    R(x - (w >> 1) + sx + 1, top + (h >> 2) + 1, 2, 1, lite);
    if (kind === 'blossom') { R(x - 2 + sx, top + 3, 1, 1, '#fff'); R(x + 3 + sx, top + (h >> 1), 1, 1, '#fff'); }
  }
  function flowers(x, y, n, seed) {
    var cols = ['#ff5d7a', '#ffd23f', '#ffffff', '#b07bff', '#ff9a3d'];
    for (var i = 0; i < n; i++) {
      var fx = x + i * 3 + ((hash(seed + i) * 2) | 0), fy = y - ((hash(seed + i * 3) * 2) | 0);
      R(fx, fy + 1, 1, 1, '#2f9a45'); R(fx, fy, 1, 1, cols[(seed + i) % cols.length]);
    }
  }
  function bench(x, y0) {
    R(x, y0 - 4, 12, 2, '#9a6a3a'); R(x, y0 - 4, 12, 1, '#c28a50'); R(x, y0 - 7, 12, 1, '#9a6a3a'); R(x, y0 - 8, 1, 4, '#6a4426'); R(x + 11, y0 - 8, 1, 4, '#6a4426');
    R(x + 1, y0 - 2, 1, 2, '#3a3a4a'); R(x + 10, y0 - 2, 1, 2, '#3a3a4a');
  }
  function lamp(x, y0, glow) {
    R(x, y0 - 18, 1, 18, '#4a4f6e'); R(x - 1, y0 - 19, 3, 2, '#4a4f6e'); R(x, y0 - 19, 1, 1, NIGHT > 0.3 ? '#fff3b0' : '#c9cfe8');
    R(x - 1, y0 - 1, 3, 1, '#3a3f5e');
    if (glow && NIGHT > 0.3) { A(0.2 * NIGHT); R(x - 8, y0 - 26, 17, 18, '#ffe9a8'); A(0.12 * NIGHT); R(x - 14, y0 - 12, 29, 12, '#ffe9a8'); A(1); }
  }
  function fountain(cx, y0, lv) {
    var w = lv >= 4 ? 30 : 24;
    R(cx - w / 2, y0 - 5, w, 5, '#aab2cc'); R(cx - w / 2, y0 - 5, w, 1, '#d8deef'); R(cx - w / 2 + 2, y0 - 4, w - 4, 3, '#4fb4ff');
    var sh = Math.floor(T * 4) % 4;
    R(cx - w / 2 + 3 + sh * 4, y0 - 4, 3, 1, '#a8e2ff'); R(cx - w / 2 + 12 - sh * 2, y0 - 3, 4, 1, '#a8e2ff');
    R(cx - 2, y0 - 10, 4, 5, '#aab2cc'); R(cx - 1, y0 - 12, 2, 2, '#d8deef');
    if (lv >= 4) { R(cx - 4, y0 - 15, 8, 2, '#aab2cc'); R(cx - 1, y0 - 18, 2, 3, '#aab2cc'); }
    // spray
    var top = lv >= 4 ? 20 : 13;
    for (var k = 0; k < 6; k++) {
      var ph = (T * 1.6 + k / 6) % 1, dx = (k - 2.5) * 1.6 * ph, dy = ph * (1 - ph) * 4 * (top - 5);
      R(cx + dx, y0 - 8 - dy, 1, 1, ph < 0.8 ? '#cdeeff' : '#5fc0ff');
    }
    A(0.25); R(cx - w / 2, y0 - 6, w, 1, '#fff'); A(1);
  }
  function playground(x, y0) {
    // swing set
    R(x, y0 - 13, 1, 13, '#c0392b'); R(x + 14, y0 - 13, 1, 13, '#c0392b'); R(x - 1, y0 - 14, 17, 2, '#e8505b');
    var sw = Math.round(Math.sin(T * 2.2) * 3);
    R(x + 4, y0 - 12, 1, 8, '#ddd'); R(x + 3 + sw, y0 - 4, 3, 1, '#3a3a4a');
    R(x + 10, y0 - 12, 1, 7, '#ddd'); R(x + 9 - sw, y0 - 5, 3, 1, '#3a3a4a');
    // slide
    R(x + 20, y0 - 11, 2, 11, '#3b82f6'); R(x + 20, y0 - 12, 5, 1, '#ffd23f');
    for (var i = 0; i < 10; i++) R(x + 25 + i, y0 - 11 + i, 1, 2, '#ffcd3c');
    R(x + 24, y0 - 11, 1, 3, '#3b82f6');
    // sandbox
    R(x + 8, y0 - 2, 14, 2, '#e8c987'); R(x + 8, y0 - 2, 14, 1, '#c7a45f');
  }
  function gazebo(x, y0) {
    for (var i = 0; i < 6; i++) R(x + 2 + i * 2, y0 - 20 + i, 24 - i * 4, 1 + (i === 5 ? 0 : 0), i % 2 ? '#c0392b' : '#e8505b');
    for (var j = 0; j < 6; j++) R(x + 2 + j * 2, y0 - 20 + j, 24 - j * 4, 1, j % 2 ? '#c0392b' : '#e8505b');
    R(x + 1, y0 - 14, 26, 2, '#7a3a2a'); R(x + 3, y0 - 12, 2, 12, '#f2e6c8'); R(x + 23, y0 - 12, 2, 12, '#f2e6c8');
    R(x, y0 - 2, 28, 2, '#bfae8e');
  }
  function stringLights(x0, x1, y, n) {
    for (var i = 0; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, yy = y + Math.round(Math.sin(i / n * Math.PI) * 3);
      R(x, yy, 1, 1, '#555a78');
      if (NIGHT > 0.2) { A(Math.min(1, NIGHT * 1.2)); R(x, yy + 1, 1, 2, ['#ff7a7a', '#ffd23f', '#7affb0', '#7ad0ff'][i % 4]); A(1); }
    }
  }

  /* ---------- ground states ---------- */
  function lotBase(px, W, y0, dirt) {
    R(px, y0 - 6, W, 6, dirt ? '#6b5a44' : '#4a8a4a');
    for (var i = 0; i < W; i += 3) { var h = hash(i + (dirt ? 1 : 9)); if (h > 0.55) R(px + i, y0 - 6 + ((h * 12) | 0) % 6, 1, 1, dirt ? '#8a7558' : '#5aa85a'); }
    R(px, y0 - 6, W, 1, dirt ? '#7d6a50' : '#5ab25a');
  }
  function fence(px, W, y0) {
    for (var x = 0; x < W; x += 8) { R(px + x, y0 - 12, 1, 12, '#8a8eaa'); }
    R(px, y0 - 10, W, 1, '#a6abc8'); R(px, y0 - 5, W, 1, '#a6abc8');
  }
  function forSale(id, st, px, W, y0, unlockedOk, d) {
    lotBase(px, W, y0, true); fence(px, W, y0);
    // sign board
    var sx = px + (W >> 1) - 26;
    R(sx + 4, y0 - 8, 2, 8, '#5a3920'); R(sx + 46, y0 - 8, 2, 8, '#5a3920');
    R(sx, y0 - 28, 52, 20, '#14183a'); R(sx + 1, y0 - 27, 50, 18, unlockedOk ? '#f4f4f8' : '#7d8199');
    art.text(ctx, unlockedOk ? 'FOR SALE' : 'LOCKED', sx + (unlockedOk ? 10 : 11), y0 - 25, unlockedOk ? '#c0392b' : '#262a47', null);
    if (unlockedOk) {
      art.text(ctx, SE.fmt(d.land), sx + 26 - (art.textW(SE.fmt(d.land)) >> 1), y0 - 17, '#14183a', null);
      var pa = 0.5 + 0.5 * Math.sin(T * 5); A(0.5 + 0.5 * pa); R(sx + 22, y0 - 36, 8, 2, '#3ddc84'); R(sx + 25, y0 - 39, 2, 8, '#3ddc84'); A(1);
    } else {
      art.text(ctx, 'LEVEL ' + d.unlock, sx + 26 - (art.textW('LEVEL ' + d.unlock) >> 1), y0 - 17, '#262a47', null);
    }
  }
  function emptyOwned(px, W, y0, d, k) {
    lotBase(px, W, y0, false);
    for (var s = 0; s < 4; s++) { var x = px + 14 + s * 49; R(x, y0 - 12, 1, 8, '#ffd23f'); R(x, y0 - 12, 4, 2, '#ff7a3d'); }
    var pa = 0.5 + 0.5 * Math.sin(T * 5), cx = px + (W >> 1);
    A(0.55 + 0.45 * pa); R(cx - 8, y0 - 22, 16, 16, '#3ddc84'); A(1);
    R(cx - 5, y0 - 15, 10, 2, '#fff'); R(cx - 1, y0 - 19, 2, 10, '#fff');
    var lab = 'BUILD ' + (d.kind === 'park' ? 'PARK' : 'SHOPS');
    art.text(ctx, lab, cx - (art.textW(lab) >> 1), y0 - 31, '#fff', '#14183a');
  }
  function construction(id, st, px, W, y0, d, k) {
    var frac = Math.max(0, Math.min(1, 1 - (st.end - Date.now()) / st.total));
    lotBase(px, W, y0, true);
    fence(px, W, y0);
    var bh = Math.round(8 + frac * 26);
    var wall = d.kind === 'park' ? '#3f9e4d' : '#9c4a3c';
    if (d.kind === 'shops') { for (var u = 0; u < 3; u++) R(px + 12 + u * 52, y0 - 6 - bh, 48, bh, u === 1 ? '#c9b58a' : wall); }
    else { R(px + 12, y0 - 10, 152, 4, '#8a7558'); for (var t = 0; t < 5; t++) if (frac > t / 5) { R(px + 20 + t * 32, y0 - 10 - Math.round(frac * 10), 3, Math.round(frac * 10), '#5a3920'); R(px + 17 + t * 32, y0 - 10 - Math.round(frac * 10) - 4, 9, 5, '#2fa84f'); } }
    // scaffolding
    for (var i = 0; i <= 6; i++) { R(px + 10 + i * 26, y0 - 6 - 36, 1, 36, '#c9a24a'); }
    for (var j = 0; j < 4; j++) { R(px + 10, y0 - 6 - 8 - j * 9, 157, 1, '#c9a24a'); }
    for (var x2 = 0; x2 < 150; x2 += 13) { R(px + 10 + x2, y0 - 6 - 36 + ((x2 / 13) & 3) * 9, 1, 9, '#a6853a'); }
    // little crane
    var cx = px + 150; R(cx, y0 - 58, 2, 52, '#ffa31a'); R(cx - 30, y0 - 59, 36, 2, '#ffa31a'); R(cx - 30, y0 - 57, 1, 12 + Math.round(Math.sin(T * 1.5) * 3), '#222');
    R(cx - 32, y0 - 45 + Math.round(Math.sin(T * 1.5) * 3), 5, 2, '#ffd23f');
    // workers
    var wk = ca.workers = ca.workers || [art.newLook('worker'), art.newLook('worker')];
    art.person(ctx, px + 40, y0 - 1, wk[0], T, 1, 'hammer'); art.person(ctx, px + 110, y0 - 1, wk[1], T + 1, -1, 'hammer');
    // dust
    for (var q = 0; q < 6; q++) { var ph = (T * 0.8 + q / 6) % 1; A((1 - ph) * 0.5); R(px + 20 + q * 24 + Math.sin(T + q) * 4, y0 - 8 - ph * 14, 3, 2, '#d8cdb0'); }
    A(1);
    // progress bar + time
    var bx = px + (W >> 1) - 30, by = y0 - 56;
    R(bx - 1, by - 1, 62, 9, '#14183a'); R(bx, by, 60, 7, '#262a47'); R(bx, by, Math.round(60 * frac), 7, '#3ddc84'); R(bx, by, Math.round(60 * frac), 2, '#8dffb4');
    var tt = SE.fmtTime(Math.max(0, (st.end - Date.now()) / 1000));
    art.text(ctx, tt, bx + 30 - (art.textW(tt) >> 1), by + 1, '#fff', '#14183a');
  }

  /* ---------- the City Park ---------- */
  var TREES = [[18, 30, 0], [152, 34, 0], [48, 26, 0], [124, 28, 0], [86, 36, 1], [8, 22, 0], [166, 24, 0]];
  function park(px, W, y0, st, dt) {
    var lv = st.lv, closed = st.closed;
    // back hedge / far tree line
    R(px, y0 - 20 - lv, W, 8 + lv, '#1f6a34');
    for (var i = 0; i < W; i += 4) { var hh = 2 + ((hash(i) * 3) | 0); R(px + i, y0 - 21 - lv - hh + 2, 4, hh, '#287a3c'); if (i % 8 === 0) R(px + i + 1, y0 - 21 - lv - hh + 2, 2, 1, '#3da556'); }
    // grass
    R(px, y0 - 12, W, 12, '#3f9e4d');
    for (var s = 0; s < W; s += 6) R(px + s, y0 - 12, 3, 12, s % 12 === 0 ? '#44a653' : '#3a9448');
    for (var d = 0; d < 40; d++) { var gx = (hash(d) * W) | 0, gy = (hash(d + 50) * 10) | 0; R(px + gx, y0 - 11 + gy, 1, 1, '#6ccf7a'); }
    R(px, y0 - 12, W, 1, '#2c7a3a');
    // path
    R(px + 6, y0 - 5, W - 12, 4, '#d6c196'); R(px + 6, y0 - 5, W - 12, 1, '#ecdcb4'); R(px + 6, y0 - 2, W - 12, 1, '#b89f70');
    for (var pp = 0; pp < W - 12; pp += 9) R(px + 6 + pp, y0 - 4, 1, 2, '#c4ae82');
    // trees
    var nT = [2, 3, 4, 5, 7][lv - 1];
    for (var t = 0; t < nT; t++) { var tr = TREES[t]; if (lv < 5 && tr[2] && lv < 4) continue; tree(px + tr[0], y0 - 5, tr[1] + (lv >= 3 ? 4 : 0), tr[2] && lv >= 4 ? 'blossom' : 'tree', Math.sin(T * 1.2 + t) * 0.6); }
    // flowers
    flowers(px + 4, y0 - 9, 3 + lv, 11); flowers(px + 60, y0 - 8, 2 + lv, 23); if (lv >= 2) flowers(px + 108, y0 - 9, 4, 37); if (lv >= 3) flowers(px + 8, y0 - 10, 5, 41);
    if (lv >= 5) { flowers(px + 66, y0 - 7, 5, 5); flowers(px + 102, y0 - 7, 5, 9); }
    // furniture
    bench(px + 28, y0);
    if (lv >= 2) { bench(px + 124, y0); fountain(px + 88, y0, lv); }
    if (lv >= 3) playground(px + 128 - (lv >= 2 ? 0 : 0) + 6, y0 - 0);
    if (lv >= 4) gazebo(px + 14, y0);
    lamp(px + 6, y0, true); lamp(px + 170, y0, true); if (lv >= 2) lamp(px + 64, y0, true); if (lv >= 3) lamp(px + 112, y0, true);
    if (lv >= 5) stringLights(px + 6, px + 64, y0 - 18, 10), stringLights(px + 64, px + 112, y0 - 18, 10), stringLights(px + 112, px + 170, y0 - 18, 10);
    // butterflies
    if (lv >= 3 && SE.sky.day > 0.4) for (var b = 0; b < lv - 1; b++) { var bx = px + 20 + b * 38 + Math.sin(T * 0.9 + b * 2) * 14, by = y0 - 14 + Math.sin(T * 1.7 + b) * 4; R(bx, by, 1, 1, '#fff'); R(bx + 1 + (Math.floor(T * 8) & 1), by - 1, 1, 1, b % 2 ? '#ffd23f' : '#ff8ab4'); }
    // sign
    R(px + 1, y0 - 15, 2, 9, '#5a3920'); R(px - 1, y0 - 22, 31, 8, '#5a3920'); R(px, y0 - 21, 29, 6, '#e8d8b0'); art.text(ctx, 'PARK', px + 8, y0 - 20, '#2c6a3a', null);
    // visitors
    if (!closed) drawCrowd(stepCrowd('R1', lv, SE.city.visitors(lv), dt), px, y0 - 1, 'R1');
    else { A(0.4); R(px, y0 - 30, W, 30, '#222a44'); A(1); R(px + 60, y0 - 22, 56, 12, '#c0392b'); R(px + 61, y0 - 21, 54, 10, '#fff'); art.text(ctx, 'CLOSED', px + 74, y0 - 19, '#c0392b', null); art.text(ctx, 'NO UPKEEP', px + 70, y0 - 8, '#fff', '#14183a'); }
  }

  /* ---------- the Shop Row ---------- */
  var SHOPS = [{ n: 'MART', wall: '#9c4a3c', trim: '#c9694f', awn: ['#e8505b', '#f7f7f7'] }, { n: 'BAKE', wall: '#c9b58a', trim: '#e6d7ae', awn: ['#3b82f6', '#f7f7f7'] }, { n: 'TOYS', wall: '#5f7fa8', trim: '#86a6cc', awn: ['#2fb36b', '#f7f7f7'] }];
  function shops(px, W, y0, st, dt) {
    var lv = st.lv, floors = [1, 2, 2, 3, 4][lv - 1], uw = 56, bx = px + 4;
    for (var u = 0; u < 3; u++) {
      var s = SHOPS[u], x = bx + u * uw, gh = 28, top = y0 - gh - (floors - 1) * 18;
      // wall
      R(x, top, uw - 1, y0 - top, s.wall); R(x, top, uw - 1, 2, s.trim);
      for (var by = top + 3; by < y0 - gh; by += 3) for (var bxx = x + (by % 2 ? 0 : 2); bxx < x + uw - 2; bxx += 5) R(bxx, by, 3, 1, 'rgba(0,0,0,0.10)');
      // upper floors
      for (var f = 0; f < floors - 1; f++) {
        var wy = top + 4 + f * 18;
        for (var w = 0; w < 2; w++) {
          var wx = x + 7 + w * 24, lit = NIGHT > 0.3 && hash(u * 7 + f * 3 + w) > 0.4;
          R(wx - 1, wy - 1, 14, 13, s.trim); R(wx, wy, 12, 11, lit ? '#ffd96a' : SE.sky.win2 || '#6ec0f0'); R(wx + 5, wy, 1, 11, s.trim); R(wx, wy + 5, 12, 1, s.trim);
          if (!lit) { A(0.35); R(wx + 1, wy + 1, 3, 4, '#fff'); A(1); }
          R(wx - 2, wy + 11, 16, 2, s.trim);
        }
        R(x, top + 15 + f * 18, uw - 1, 1, 'rgba(0,0,0,0.2)');
      }
      // shopfront
      var fy = y0 - gh;
      R(x, fy, uw - 1, gh, 'rgba(0,0,0,0.12)');
      var warm = NIGHT > 0.25 ? '#ffe49a' : '#9ad8ff';
      R(x + 4, fy + 9, 32, 17, '#2b2f55'); R(x + 5, fy + 10, 30, 15, warm);
      if (NIGHT > 0.25) { A(0.18 * NIGHT); R(x + 2, y0, 36, 5, '#ffe49a'); A(1); }
      R(x + 5, fy + 10, 30, 3, 'rgba(255,255,255,0.35)');
      R(x + 40, fy + 8, 11, 20, '#2b2f55'); R(x + 41, fy + 9, 9, 19, u === 1 ? '#a8663a' : '#7a4a2e'); R(x + 48, fy + 19, 1, 2, '#ffd23f');
      // goods in window
      for (var g = 0; g < 4; g++) R(x + 8 + g * 7, fy + 20, 4, 4, ['#e8505b', '#ffd23f', '#3fa7ff', '#4ed48a'][(g + u) % 4]);
      // awning
      for (var a = 0; a < uw - 3; a += 4) { R(x + 1 + a, fy + 3, 4, 5, s.awn[(a / 4 | 0) % 2]); R(x + 1 + a, fy + 8, 4, 1, 'rgba(0,0,0,0.25)'); }
      // sign
      R(x + 8, fy - 3, 28, 7, '#14183a'); R(x + 9, fy - 2, 26, 5, '#2b2f6b'); art.text(ctx, s.n, x + 12, fy - 2, NIGHT > 0.3 && Math.floor(T * 1.5 + u) % 5 ? '#ffd23f' : '#fff3a0', null);
      // roof
      R(x - 1, top - 2, uw + 1, 2, '#3a3f5e');
      if (u === 0) { R(x + 6, top - 8, 8, 6, '#8a8eaa'); R(x + 7, top - 7, 6, 1, '#b4b9d2'); }
      if (u === 1 && lv >= 2) { R(x + 30, top - 9, 1, 7, '#555a78'); R(x + 27, top - 7, 7, 1, '#555a78'); R(x + 28, top - 5, 5, 1, '#555a78'); }
      if (u === 2) { R(x + 12, top - 7, 12, 5, '#6a6e8a'); R(x + 14, top - 6, 8, 1, '#8a8eaa'); }
    }
    var topAll = y0 - 28 - (floors - 1) * 18;
    if (lv >= 4) { R(px + 70, topAll - 22, 38, 16, '#14183a'); R(px + 71, topAll - 21, 36, 14, '#2b2f6b'); art.text(ctx, 'SALE', px + 80, topAll - 17, Math.floor(T * 3) % 2 ? '#ff7a7a' : '#ffd23f', null); R(px + 78, topAll - 6, 2, 4, '#555a78'); R(px + 98, topAll - 6, 2, 4, '#555a78'); }
    if (lv >= 5) { for (var gx = 0; gx < W; gx += 8) { R(px + gx, topAll - 4, 3, 2, '#2fa84f'); R(px + gx + 1, topAll - 5, 1, 1, '#ffd23f'); } stringLights(px + 4, px + 172, topAll - 8, 16); }
    if (lv >= 3) { lamp(px + 2, y0, true); lamp(px + 172, y0, true); }
    // shoppers on the sidewalk, in front of the windows
    drawCrowd(stepCrowd('L1', lv, 2 + lv, dt), px, y0 + 5, 'L1');
  }

  /* ---------- entry point ---------- */
  // returns nothing; draws plot `id` with its left edge at screen x `px`
  ca.drawPlot = function (c, id, px, y0, t, night, dt) {
    ctx = c; T = t; NIGHT = night;
    var d = SE.PLOTS[id], k = SE.CITY[d.kind], st = SE.city.get(id), W = d.w;
    if (px > 400 || px + W < -10) return;
    if (!st || !st.own) { forSale(id, st, px, W, y0, SE.game.S().level >= d.unlock, d); }
    else if (st.end > 0) construction(id, st, px, W, y0, d, k);
    else if (st.lv <= 0) emptyOwned(px, W, y0, d, k);
    else if (d.kind === 'park') park(px, W, y0, st, dt);
    else shops(px, W, y0, st, dt);
    // evening shade over the plot, then keep lamps/lit windows readable
    if (night > 0.2) { A(0.16 * night); R(px, y0 - 70, W, 70, '#05061a'); A(1); }
  };
})(window.SE);
