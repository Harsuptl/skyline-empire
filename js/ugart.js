'use strict';
/* Skyline Empire - underground cross-section art.
   Five chambers under the tower (168 x 44 px each): Parking, Storage, Mall, Utilities, Metro.
   Each can be: locked, waiting for the level above, ready to dig, dug (empty), under construction, or built.
   Everything is drawn with fillRect, like the rest of the game. */
(function (SE) {
  var art = SE.art, U = SE.ugArt = {};
  var c, ox, oy, T = 0, DT = 0;
  var W = 168, H = 44;
  function R(x, y, w, h, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, w, h); }
  function P(x, y, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, 1, 1); }
  function A(a) { c.globalAlpha = a; }
  function fl(p, ph) { return Math.floor(T * p + (ph || 0)) % 2 === 0; }
  function hsh(n) { var q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); }
  function tri(v) { v = v - Math.floor(v); return v < 0.5 ? v * 2 : 2 - v * 2; }
  function txt(s, x, y, col, sh) { art.text(c, s, ox + x, oy + y, col, sh === undefined ? '#0a0814' : sh); }
  function txtC(s, cx, y, col, sh) { txt(s, cx - (art.textW(s) >> 1), y, col, sh); }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - (1 - t) * (1 - t); }

  // dirt reveal after digging: soil falls away from the top
  U.reveal = {};
  U.trigger = function (id) { U.reveal[id] = 1.4; };

  /* ---------------- shared pieces ---------------- */
  function shell(wall, line, floor, ft) {
    R(0, 0, W, H, wall);
    for (var x = 0; x < W; x += 28) R(x, 4, 1, 34, line);
    R(0, 38, W, 6, floor); R(0, 38, W, 1, ft);
    R(0, 0, W, 3, '#25213a'); R(0, 3, W, 1, '#4a4468');
    R(0, 5, W, 2, '#4d5470'); R(0, 5, W, 1, '#7a84a6');
    A(0.2); R(0, 7, W, 5, '#000'); A(0.1); R(0, 12, W, 5, '#000'); A(1);   // soft shadow under the ceiling
    A(0.14); R(0, 36, W, 2, '#000'); A(1);
  }
  function tube(x, flick) {
    R(x, 7, 16, 2, '#3a3f5a'); R(x + 1, 8, 14, 1, flick ? '#c9c4a0' : '#fffbe0');
    if (!flick) { A(0.1); R(x - 7, 9, 30, 26, '#fff6c0'); A(0.07); R(x - 12, 9, 40, 30, '#fff6c0'); A(1); }
  }
  function car(x, y, col, dir) {
    A(0.32); R(x + 1, y, 16, 1, '#000'); A(1);
    R(x, y - 5, 17, 4, col); R(x + 3, y - 8, 10, 3, col);
    R(x + 4, y - 7, 3, 2, '#bfe8ff'); R(x + 8, y - 7, 4, 2, '#bfe8ff'); R(x + 7, y - 8, 1, 3, col);
    R(x, y - 5, 17, 1, 'rgba(255,255,255,0.3)'); R(x, y - 2, 17, 1, 'rgba(0,0,0,0.25)');
    R(x + 2, y - 2, 4, 3, '#111'); R(x + 11, y - 2, 4, 3, '#111'); R(x + 3, y - 1, 2, 1, '#888'); R(x + 12, y - 1, 2, 1, '#888');
    if (dir > 0) { R(x + 16, y - 4, 1, 2, '#fff6a8'); R(x, y - 4, 1, 2, '#d9363e'); } else { R(x, y - 4, 1, 2, '#fff6a8'); R(x + 16, y - 4, 1, 2, '#d9363e'); }
  }
  var CARCOL = ['#e8505b', '#3b82f6', '#ffcd3c', '#4ed48a', '#b07bff', '#ff8a3d', '#e8e8f0', '#36c9c0'];
  var looks = {};
  function look(key, kind) { return looks[key] || (looks[key] = art.newLook(kind)); }
  function person(x, y, key, dir, pose, kind) { art.person(c, ox + x, oy + y, look(key, kind), T, dir, pose || 'walk'); }

  /* ---------------- B1: parking ---------------- */
  function parking(lv) {
    shell('#3a3d52', '#34374b', '#2c2e40', '#4d5170');
    tube(24, fl(0.3, 2) && hsh(Math.floor(T * 0.3)) > 0.7); tube(74); tube(124);
    // a car driving in the back lane (it comes down the ramp, passes the barrier, leaves)
    var p = T % 24, cx = -18 + p * 9.5, cy = cx < 22 ? 22 + Math.max(0, (cx + 18) / 40) * 11 : 33;
    if (p < 19) car(Math.round(cx), Math.round(cy), CARCOL[Math.floor(T / 24) % CARCOL.length], 1);
    // ramp from the street (left)
    for (var i = 0; i < 24; i++) { var yy = 12 + Math.floor(i * 0.95); R(i, yy, 1, 38 - yy, '#242638'); R(i, yy, 1, 1, '#5a5e7e'); }
    R(4, 15, 7, 1, '#7fe08a'); R(9, 14, 1, 3, '#7fe08a'); R(8, 13, 1, 5, '#7fe08a');
    // pillars with hazard stripes
    for (var x = 24; x < W; x += 48) {
      R(x, 7, 6, 31, '#555a74'); R(x, 7, 1, 31, '#6f7596'); R(x + 5, 7, 1, 31, '#3b3e55');
      for (var s = 0; s < 4; s++) { R(x, 26 + s * 3, 6, 1, '#ffd23f'); R(x, 27 + s * 3, 6, 2, '#1b1b26'); }
    }
    // exit barrier
    var near = p > 14 && p < 19.5;
    R(155, 28, 4, 10, '#c93340'); R(155, 28, 4, 1, '#ff7a85');
    if (near) { R(159, 26, 6, 1, '#fff'); R(163, 20, 1, 6, '#fff'); } else { R(145, 29, 14, 2, '#fff'); R(149, 29, 2, 2, '#c93340'); R(153, 29, 2, 2, '#c93340'); R(141, 29, 4, 2, '#fff'); }
    R(156, 32, 2, 2, near ? '#3ddc84' : '#ff4d4d');
    // parking bays: floor lines + parked cars
    var occ = Math.min(6, 1 + lv * 1);
    for (var b = 0; b < 6; b++) {
      var bx = 26 + b * 21;
      R(bx, 39, 1, 5, '#e8e8f4');
      if (b < occ || hsh(b * 7 + lv) > 0.8 && b < 6) car(bx + 2, 42, CARCOL[(b * 3 + 1) % CARCOL.length], b % 2 ? 1 : -1);
      if (lv >= 3 && b % 2 === 0) { R(bx + 19, 30, 2, 12, '#2a2d44'); R(bx + 19, 30, 2, 4, fl(1.5, b) ? '#3ddc84' : '#2a9a5a'); R(bx + 18, 34, 1, 5, '#7a7f99'); }
    }
    R(26 + 6 * 21, 39, 1, 5, '#e8e8f4');
    // blue P sign
    R(104, 10, 15, 11, '#14102a'); R(105, 11, 13, 9, '#2a62c4'); txt('P', 109, 13, '#fff', '#12318a'); R(108, 21, 1, 3, '#7a84a6'); R(116, 21, 1, 3, '#7a84a6');
    // valet kiosk at level 5
    if (lv >= 5) { R(139, 28, 12, 10, '#1b1830'); R(140, 29, 10, 6, '#8fe0ff'); R(140, 29, 10, 1, '#d8f4ff'); R(139, 27, 12, 2, '#ffd23f'); }
    // a driver walks from a car to the lift
    var wp = tri(T / 18), wx = 46 + wp * 84;
    person(Math.round(wx), 43, 'pk1', wp > T % 1 ? 1 : 1, 'walk');
    if (lv >= 3) person(Math.round(40 + tri(T / 13 + 0.4) * 90), 43, 'pk2', 1, 'walk');
  }

  /* ---------------- B2: storage ---------------- */
  var BOXC = [['#c98a4a', '#e8b878'], ['#4a8bd6', '#7fb4ee'], ['#d9573d', '#f0866f'], ['#58b86a', '#8de0a0'], ['#b98ad9', '#d9b8f0']];
  function crate(x, y, w, h, i) { var k = BOXC[i % BOXC.length]; R(x, y, w, h, k[0]); R(x, y, w, 1, k[1]); R(x + (w >> 1), y, 1, h, 'rgba(0,0,0,0.25)'); R(x, y + h - 1, w, 1, 'rgba(0,0,0,0.25)'); }
  function forklift(x, y, dir, lift, carry) {
    A(0.3); R(x, y, 16, 1, '#000'); A(1);
    var fx = dir > 0 ? x + 12 : x - 1;
    R(x + 1, y - 7, 11, 5, '#ffcd3c'); R(x + 1, y - 7, 11, 1, '#ffe88a'); R(x + 3, y - 12, 6, 5, '#2a2d44'); R(x + 4, y - 11, 4, 3, '#8fe0ff');
    R(x + 3, y - 13, 7, 1, '#ffcd3c'); R(x + 2, y - 2, 4, 3, '#111'); R(x + 9, y - 2, 4, 3, '#111');
    R(fx, y - 14, 2, 14, '#7a84a6'); R(fx + (dir > 0 ? 1 : -3), y - 2 - lift, 4, 1, '#cfd6e6');
    if (carry) crate(fx + (dir > 0 ? 1 : -3), y - 8 - lift, 4, 6, 1);
    if (fl(3)) P(x + 6, y - 14, '#ffb347');
  }
  function storage(lv) {
    shell('#37323f', '#302b39', '#2a2733', '#4a4559');
    tube(18, false); tube(76); tube(134, fl(0.2, 1) && hsh(Math.floor(T * 0.2)) > 0.8);
    var fill = 0.3 + 0.14 * lv;
    for (var r = 0; r < 4; r++) {
      var rx = 8 + r * 40;
      R(rx, 12, 2, 26, '#d87a2c'); R(rx + 34, 12, 2, 26, '#d87a2c');
      for (var sh = 0; sh < 3; sh++) {
        var sy = 20 + sh * 9;
        R(rx, sy, 36, 1, '#7a84a6'); R(rx, sy + 1, 36, 1, '#3a3f5a');
        for (var q = 0; q < 4; q++) if (hsh(r * 31 + sh * 7 + q * 3 + 1) < fill) { crate(rx + 3 + q * 8, sy - 6, 7, 6, r + sh + q); }
      }
      if (lv >= 2) { R(rx + 12, 11, 12, 3, '#14102a'); txtC(String.fromCharCode(65 + r) + (lv >= 4 ? '1' : ''), rx + 18, 9, '#ffd23f', null); }
    }
    // floor markings + stacked pallets
    for (var m = 0; m < W; m += 12) R(m, 41, 6, 1, '#ffd23f');
    crate(2, 32, 9, 6, 0); crate(2, 26, 9, 6, 3); crate(155, 32, 10, 6, 2); crate(156, 26, 8, 6, 4);
    // conveyor (lv3+)
    if (lv >= 3) {
      R(14, 36, 40, 3, '#3a3f5a'); R(14, 36, 40, 1, '#7a84a6');
      for (var d = 0; d < 40; d += 4) R(14 + ((d + Math.floor(T * 10)) % 40), 37, 1, 1, '#9aa3c0');
      var bp = (T * 8) % 44; if (bp < 38) crate(14 + Math.floor(bp), 31, 7, 5, 4);
    }
    // forklifts
    var f1 = tri(T / 22), fx = 24 + f1 * 100, fd = (Math.floor(T / 11) % 2 === 0) ? 1 : -1;
    forklift(Math.round(fx), 43, fd, Math.round(Math.abs(Math.sin(T * 0.9)) * 12), true);
    if (lv >= 3) { var f2 = tri(T / 17 + 0.5); forklift(Math.round(130 - f2 * 90), 43, (Math.floor(T / 8.5 + 0.5) % 2 === 0) ? -1 : 1, 2, false); }
    // smart warehouse scanner (lv5)
    if (lv >= 5) { R(60, 9, 48, 1, '#8a93ad'); var sx = 62 + Math.floor(tri(T / 3) * 44); R(sx, 10, 1, 28, 'rgba(255,60,60,0.55)'); R(sx - 1, 9, 3, 2, '#ff4d4d'); }
    person(96 + Math.floor(tri(T / 15) * 20), 43, 'st1', 1, 'walk', 'worker');
  }

  /* ---------------- B3: mall ---------------- */
  function mall(lv) {
    shell('#d6cdea', '#c6bcdf', '#cfc7e6', '#f4efff');
    // warm light
    A(0.12); R(0, 8, W, 28, '#fff0c0'); A(1);
    for (var t = 0; t < W; t += 8) { R(t, 39, 4, 2, '#e9e3f5'); R(t + 4, 41, 4, 2, '#e9e3f5'); R(t, 41, 4, 2, '#b4abd0'); R(t + 4, 39, 4, 2, '#b4abd0'); }
    var open = SE_ug().shopsOpen(lv);
    var names = ['CAFE', 'TOYS', 'TECH'], aw = ['#e8505b', '#3b82f6', '#4ed48a'], inside = ['#ffe9b8', '#d6ecff', '#d6ffe4'];
    for (var s = 0; s < 3; s++) {
      var sx = 4 + s * 33;
      R(sx, 9, 31, 30, '#6a5f8a'); R(sx + 1, 14, 29, 24, '#2a2540');
      if (s < open) {
        R(sx + 2, 15, 27, 23, inside[s]); A(0.35); R(sx + 2, 15, 27, 7, '#fff'); A(1);
        for (var it = 0; it < 6; it++) { R(sx + 4 + it * 4, 22 + (it % 2) * 6, 3, 4, ['#e8505b', '#ffcd3c', '#3b82f6', '#b07bff'][(it + s) % 4]); }
        R(sx + 2, 28, 27, 1, '#8a7fa4'); R(sx + 2, 34, 27, 1, '#8a7fa4');
      } else {
        R(sx + 2, 15, 27, 23, '#8a8aa0'); for (var h = 16; h < 38; h += 3) R(sx + 2, h, 27, 1, '#6a6a80');
        txtC('SOON', sx + 15, 24, '#d8d8e8', '#4a4a60');
      }
      for (var a = 0; a < 31; a += 4) { R(sx + a, 9, 2, 5, aw[s]); R(sx + a + 2, 9, 2, 5, '#fff'); }
      R(sx, 14, 31, 1, 'rgba(0,0,0,0.25)');
      if (s < open) { R(sx + 4, 15, art.textW(names[s]) + 3, 6, '#14102a'); txt(names[s], sx + 6, 16, ['#ff8f8f', '#9ad0ff', '#9bffb0'][s], null); }
    }
    // fountain + neon sign
    R(104, 8, 24, 10, '#14102a'); R(105, 9, 22, 8, '#241a44'); txtC('MALL', 116, 11, fl(1.2) ? '#ff6fb1' : '#ffd23f', null);
    R(102, 33, 28, 5, '#7f8fb8'); R(102, 33, 28, 1, '#b8c4e6'); R(104, 34, 24, 3, '#4aa8ff');
    for (var j = 0; j < 5; j++) { var jh = 6 + Math.floor(Math.abs(Math.sin(T * 3 + j)) * 6); R(106 + j * 5, 33 - jh, 1, jh, '#bfe8ff'); P(106 + j * 5, 32 - jh, '#fff'); }
    // escalator
    R(134, 8, 30, 4, '#7a6fa0');
    for (var k = 0; k < 11; k++) { var ex = 133 + k * 3, ey = 36 - k * 2; R(ex, ey, 3, 2, ((k + Math.floor(T * 4)) % 2) ? '#c9c9d8' : '#8a8aa6'); R(ex, ey + 2, 3, 10 + (11 - k) * 2 - 12 > 0 ? 3 : 0, '#4a4868'); }
    for (var q = 0; q < 12; q++) { R(133 + q * 3, 31 - q * 2, 3, 1, '#ffd23f'); }
    for (var rp = 0; rp < 3; rp++) { var pr = ((T * 0.12 + rp * 0.33) % 1), pxx = 134 + pr * 30, pyy = 38 - pr * 22; art.person(c, ox + Math.round(pxx), oy + Math.round(pyy), look('ml' + rp), T, 1, 'stand'); }
    // shoppers
    for (var sp = 0; sp < 2 + (lv >= 3 ? 2 : 0); sp++) {
      var tp = tri(T / (14 + sp * 4) + sp * 0.23);
      person(Math.round(12 + tp * 118), 43, 'sh' + sp, 1, 'walk');
    }
    if (lv >= 4) { R(78, 34, 14, 4, '#b06a3a'); R(76, 30, 18, 2, '#e8505b'); R(78, 32, 14, 2, '#fff'); R(82, 32, 1, 2, '#e8505b'); R(88, 32, 1, 2, '#e8505b'); }
  }

  /* ---------------- B4: utilities ---------------- */
  function pad(x, w, label) { R(x, 20, w, 18, '#1d2331'); for (var i = 0; i < w; i += 3) R(x + i, 20, 1, 1, '#4a5470'); for (var j = 0; j < w; j += 3) R(x + j, 37, 1, 1, '#4a5470'); txtC(label, x + (w >> 1), 27, '#4a5470', null); }
  function turbine(x, y, w, h, spd) {
    R(x, y, w, h, '#5d6b86'); R(x, y, w, 2, '#8da0c4'); R(x, y + h - 2, w, 2, '#3a4358');
    var cx = x + (w >> 1), cy = y + (h >> 1), rr = (Math.min(w, h) >> 1) - 3;
    R(cx - rr - 1, cy - rr - 1, rr * 2 + 3, rr * 2 + 3, '#1b2030');
    var ang = T * spd;
    for (var b = 0; b < 4; b++) { var a = ang + b * Math.PI / 2; for (var r = 1; r <= rr; r++) P(cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), r > rr - 2 ? '#fff' : '#9fb4d8'); }
    R(cx - 1, cy - 1, 3, 3, '#ffd23f');
    for (var bolt = 3; bolt < w - 2; bolt += 6) { P(x + bolt, y + 1, '#2a3248'); P(x + bolt, y + h - 3, '#2a3248'); }
  }
  function utilities(lv) {
    shell('#2a3242', '#313b4f', '#242a38', '#3d475f');
    tube(30, false); tube(100, fl(0.4, 0) && hsh(Math.floor(T * 0.4)) > 0.85);
    // pipes: blue water (top), orange power cable
    R(0, 12, W, 2, '#2a62c4'); R(0, 12, W, 1, '#5fb4ff'); R(0, 16, W, 2, '#8a4a1c'); R(0, 16, W, 1, '#e08a3c');
    for (var f = 0; f < W; f += 14) { var fp = (f + Math.floor(T * 18)) % W; P(fp, 12, '#d8f0ff'); P((W - fp) % W, 17, '#ffd98a'); }
    for (var fl2 = 20; fl2 < W; fl2 += 28) { R(fl2, 11, 3, 8, '#8a93ad'); R(fl2, 11, 3, 1, '#c8d0e8'); }
    // unit slots
    var slot = [
      { x: 4, w: 46, lv: 1, draw: function () { turbine(4, 20, 46, 18, 4); } },
      { x: 54, w: 14, lv: 1, draw: function () { tank(54, 1); } },
      { x: 71, w: 14, lv: 2, draw: function () { tank(71, 2); } },
      { x: 88, w: 30, lv: 3, draw: function () { turbine(88, 24, 30, 14, 6); } },
      { x: 122, w: 18, lv: 4, draw: function () { transformer(122); } },
      { x: 144, w: 22, lv: 1, draw: function () { panel(144); } }
    ];
    slot.forEach(function (s) { if (lv >= s.lv) s.draw(); else pad(s.x, s.w, '+'); });
    if (lv >= 5) { for (var l = 0; l < W; l += 6) P(l + 2, 9, fl(2, l) ? '#3ddc84' : '#1f6a3a'); R(0, 9, W, 1, 'rgba(120,255,160,0.18)'); }
    // hazard stripe along the floor edge
    for (var hz = 0; hz < W; hz += 8) { R(hz, 42, 4, 2, '#ffd23f'); R(hz + 4, 42, 4, 2, '#1b1b26'); }
    person(20 + Math.floor(tri(T / 16) * 120), 41, 'ut1', 1, 'walk', 'worker');
  }
  function tank(x, k) {
    R(x, 22, 14, 16, '#7a8aa8'); R(x, 22, 14, 2, '#b8c8e8'); R(x, 36, 14, 2, '#4a566e'); R(x + 1, 24, 2, 12, 'rgba(255,255,255,0.22)');
    R(x + 3, 24, 8, 12, '#12304e'); var lvlw = 4 + Math.floor((Math.sin(T * 0.7 + k) * 0.5 + 0.5) * 6);
    R(x + 3, 36 - lvlw, 8, lvlw, '#4aa8ff'); R(x + 3, 36 - lvlw, 8, 1, '#bfe8ff');
    R(x + 6, 18, 2, 4, '#8a93ad'); R(x + 5, 12, 4, 6, '#2a62c4');
  }
  function transformer(x) {
    R(x, 24, 18, 14, '#4a5470'); R(x, 24, 18, 2, '#8a93ad'); R(x + 2, 28, 14, 8, '#2a3248');
    for (var i = 0; i < 3; i++) { R(x + 2 + i * 6, 18, 3, 6, '#cfd6e6'); R(x + 2 + i * 6, 17, 3, 1, '#ffd23f'); }
    for (var q = 0; q < 4; q++) R(x + 3 + q * 3, 30, 2, 4, fl(2 + q, q) ? '#3ddc84' : '#1f6a3a');
    if (fl(5, 1) && hsh(Math.floor(T * 5)) > 0.6) { P(x + 3, 15, '#fff'); P(x + 9, 14, '#bfe8ff'); P(x + 14, 15, '#fff'); }
  }
  function panel(x) {
    R(x, 20, 22, 18, '#3a4358'); R(x, 20, 22, 1, '#8a93ad'); R(x + 2, 22, 18, 8, '#0c1a14');
    var gy = 0; for (var i = 0; i < 18; i++) { var v = 3 + Math.floor((Math.sin(T * 2 + i * 0.5) * 0.5 + 0.5) * 4); P(x + 2 + i, 29 - v, '#6dff8f'); gy = v; }
    for (var k = 0; k < 6; k++) R(x + 2 + k * 3, 32, 2, 2, fl(1 + k * 0.3, k) ? ['#ff4d4d', '#ffd23f', '#3ddc84'][k % 3] : '#2a2d44');
    R(x + 2, 35, 18, 1, '#2a2d44');
  }

  /* ---------------- B5: metro ---------------- */
  var metro = { people: [], phase: -1, t: 0 };
  function metroPeople(lv, doors, stopX, p) {
    var M = metro;
    if (p < 0.2 && M.phase !== 0) {       // a new train cycle: new waiting passengers come in from the gate
      M.phase = 0;
      for (var i = 0; i < 1 + lv; i++) M.people.push({ x: 163 + i * 4, y: 42, tx: doors[i % doors.length] + (i % 2 ? 4 : -2), st: 'in', a: 0, look: art.newLook(), dir: -1, wait: i * 0.4 });
    }
    if (p >= 5 && M.phase === 0) {         // doors open: waiting people board, others get off
      M.phase = 1;
      M.people.forEach(function (q) { if (q.st === 'wait' || q.st === 'in') { q.st = 'board'; q.tx = q.tx; } });
      for (var j = 0; j < 1 + lv; j++) M.people.push({ x: doors[j % doors.length] + 3, y: 42, tx: 160 + (j % 3) * 2, st: 'out', a: 1, look: art.newLook(), dir: 1, wait: j * 0.35 });
    }
    if (p >= 12 && M.phase === 1) M.phase = 2;
    for (var n = M.people.length - 1; n >= 0; n--) {
      var q = M.people[n];
      if (q.wait > 0) { q.wait -= DT; continue; }
      if (q.st === 'in') { q.dir = -1; q.x += -9 * DT; if (q.x <= q.tx) { q.x = q.tx; q.st = 'wait'; q.dir = 1; } q.a = Math.min(1, q.a + DT * 2); }
      else if (q.st === 'board') { var d = q.tx - q.x; if (Math.abs(d) > 1) { q.x += Math.sign(d) * 9 * DT; q.dir = d > 0 ? 1 : -1; } else { q.a -= DT * 2.2; if (q.a <= 0) M.people.splice(n, 1); } }
      else if (q.st === 'out') { q.x += 8 * DT; q.dir = 1; if (q.x >= q.tx) { q.a -= DT * 2; if (q.a <= 0) M.people.splice(n, 1); } }
    }
    if (M.people.length > 14) M.people.length = 14;
  }
  function metroTrain(lv, p) {
    var cars = SE_ug().trainCars(lv), len = cars * 28, stopX = Math.round((W - len) / 2), x;
    if (p < 4) x = -len + (stopX + len) * ease(p / 4);
    else if (p < 13) x = stopX;
    else if (p < 17) x = stopX + (W - stopX + 4) * Math.pow((p - 13) / 4, 2);
    else x = -9999;
    var doors = [], moving = p < 4.2 || (p >= 13 && p < 17), open = p >= 5 && p < 12;
    for (var k = 0; k < cars; k++) { doors.push(stopX + k * 28 + 6); doors.push(stopX + k * 28 + 21); }
    return { x: Math.round(x), cars: cars, doors: doors, stopX: stopX, open: open, moving: moving, len: len };
  }
  function trainCar(x, k, cars, open, head, tail) {
    var y = 11;
    R(x, y, 28, 21, '#d8def0'); R(x, y, 28, 2, '#f4f7ff'); R(x, y + 11, 28, 2, '#2a62c4'); R(x, y + 13, 28, 1, '#12318a'); R(x, y + 19, 28, 2, '#4a5470');
    R(x, y, 1, 21, '#aab2cc'); R(x + 27, y, 1, 21, '#aab2cc');
    for (var w = 0; w < 28; w += 1) { if ((w > 1 && w < 5) || (w > 10 && w < 17) || (w > 23 && w < 26)) R(x + w, y + 3, 1, 6, '#2a3a6a'); }
    R(x + 2, y + 3, 3, 6, '#9fd6ff'); R(x + 11, y + 3, 6, 6, '#9fd6ff'); R(x + 23, y + 3, 3, 6, '#9fd6ff');
    R(x + 11, y + 3, 6, 1, '#e8f6ff');
    for (var d = 0; d < 2; d++) {        // doors
      var dx = x + (d ? 19 : 4), dw = 6;
      R(dx, y + 2, dw, 17, open ? '#1c1a2e' : '#b0b8d4');
      if (open) { R(dx + 1, y + 3, dw - 2, 16, '#f3e9b8'); R(dx, y + 2, 1, 17, '#8a93b0'); R(dx + dw - 1, y + 2, 1, 17, '#8a93b0'); }
      else { R(dx + dw / 2 - 1, y + 3, 1, 16, '#8a93b0'); R(dx + 1, y + 4, dw - 2, 5, '#9fd6ff'); }
    }
    R(x + 2, y + 21, 7, 2, '#15131f'); R(x + 19, y + 21, 7, 2, '#15131f');
    if (head) { R(x + 27, y + 14, 1, 3, '#fff6a8'); A(0.2); R(x + 27, y + 12, 6, 7, '#fff6a8'); A(1); }
    if (tail) { R(x, y + 15, 1, 2, '#ff4d4d'); }
  }
  function metroStation(lv) {
    // tiled station wall
    R(0, 0, W, H, '#e4eaf6'); R(0, 0, W, 3, '#25213a'); R(0, 3, W, 1, '#4a4468');
    for (var x = 0; x < W; x += 12) R(x, 4, 1, 30, '#d2dae8'); for (var y = 8; y < 34; y += 8) R(0, y, W, 1, '#d2dae8');
    R(0, 5, W, 2, '#5d6b86'); tube(14, false); tube(76); tube(138);
    A(0.1); R(0, 7, W, 26, '#fffbe0'); A(1);
    var p = T % 20, tr = metroTrain(lv, p);
    metroPeople(lv, tr.doors, tr.stopX, p);
    // tunnel mouths with signals
    R(0, 8, 9, 26, '#07060f'); R(0, 8, 9, 2, '#15131f'); R(W - 9, 8, 9, 26, '#07060f'); R(W - 9, 8, 9, 2, '#15131f');
    var green = p > 3.2 && p < 14;
    R(11, 9, 2, 6, '#25213a'); R(11, 9, 2, 2, green ? '#3ddc84' : '#ff4d4d'); R(11, 12, 2, 2, green ? '#1f6a3a' : '#7a1f1f');
    // rails + track bed
    R(0, 33, W, 1, '#9aa3c0'); R(0, 34, W, 2, '#1b1830'); for (var s = 0; s < W; s += 6) R(s, 34, 3, 1, '#4a3f5a');
    // the train
    if (tr.x > -tr.len - 2 && tr.x < W + 2) {
      for (var k = 0; k < tr.cars; k++) {
        var cx = tr.x + k * 28; if (cx < -30 || cx > W) continue;
        c.save(); c.beginPath(); c.rect(ox + 9, oy + 8, W - 18, 30); c.clip();
        trainCar(cx, k, tr.cars, tr.open, k === tr.cars - 1, k === 0);
        c.restore();
      }
    }
    // platform (foreground)
    R(0, 36, W, 8, '#8d94b0'); R(0, 36, W, 1, '#ffd23f'); for (var d = 0; d < W; d += 3) R(d, 37, 1, 1, '#c8cde0'); R(0, 38, W, 6, '#7e85a2'); R(0, 43, W, 1, '#5d6485');
    for (var tp = 0; tp < W; tp += 12) R(tp, 41, 6, 1, '#8d94b0');
    // station sign, clock, bench, ticket gates
    R(62, 8, 44, 10, '#14102a'); R(63, 9, 42, 8, '#2a62c4'); R(65, 10, 6, 6, '#fff'); R(66, 11, 4, 4, '#2a62c4'); txt('M', 67, 11, '#fff', null); txt('CENTRAL', 73, 11, '#fff', '#12318a');
    R(112, 10, 9, 9, '#14102a'); R(113, 11, 7, 7, '#fff'); R(116, 12, 1, 3, '#14102a'); R(116, 14, 3, 1, '#14102a');
    if (lv >= 2) { for (var g = 0; g < 2; g++) { R(148 + g * 8, 28, 4, 8, '#3a4358'); R(148 + g * 8, 28, 4, 2, '#3ddc84'); R(149 + g * 8, 31, 2, 2, '#8fe0ff'); } }
    if (lv >= 3) { R(20, 30, 14, 2, '#8a5a34'); R(21, 32, 2, 4, '#5a3920'); R(31, 32, 2, 4, '#5a3920'); }
    if (lv >= 4) { R(40, 12, 16, 12, '#14102a'); R(41, 13, 14, 10, '#4aa8ff'); for (var l2 = 0; l2 < 3; l2++) R(43, 15 + l2 * 3, 10, 1, '#fff'); }
    if (lv >= 5) { R(124, 20, 34, 9, '#14102a'); txtC(fl(0.5) ? 'NEXT 2M' : 'ON TIME', 141, 22, '#ffd23f', null); }
    // people on the platform
    metro.people.forEach(function (q) { if (q.wait > 0) return; A(Math.max(0, Math.min(1, q.a))); art.person(c, ox + Math.round(q.x), oy + 42, q.look, T, q.dir, (q.st === 'wait') ? 'stand' : 'walk'); A(1); });
    // trains leave a breeze: a few drifting dust bits
    if (tr.moving) { for (var br = 0; br < 5; br++) P((br * 37 + Math.floor(T * 40)) % W, 36 + (br % 2), '#c8cde0'); }
  }
  function SE_ug() { return SE.ug; }

  /* ---------------- not built yet ---------------- */
  function soil(i) {
    var cols = ['#2a2233', '#262033', '#221c30', '#1d1829', '#191525'], base = cols[i % 5];
    R(0, 0, W, H, base);
    for (var k = 0; k < 70; k++) { var hx = Math.floor(hsh(i * 91 + k) * W), hy = Math.floor(hsh(i * 53 + k * 3) * H), hv = hsh(k + i * 7); R(hx, hy, 1 + (hv > 0.7 ? 1 : 0), 1, hv > 0.85 ? '#4a3f5a' : (hv > 0.3 ? '#342c44' : '#17121f')); }
    for (var q = 0; q < 5; q++) { var rx = Math.floor(hsh(i * 17 + q) * (W - 8)), ry = Math.floor(hsh(i * 29 + q) * (H - 6)); R(rx, ry, 5, 3, '#3d3350'); R(rx + 1, ry, 3, 1, '#5a4f70'); }
    if (i % 2 === 0) { R(20, 30, 8, 1, '#d8cdb0'); R(26, 31, 3, 2, '#d8cdb0'); R(18, 30, 2, 2, '#d8cdb0'); }     // buried bone
    else { var gx = 120 + (i * 13) % 20; R(gx, 22, 3, 3, '#3ddc84'); if (fl(2, i)) P(gx + 1, 21, '#fff'); }       // buried gem
  }
  function plate(cx, y, w, h, border) { R(cx - (w >> 1) - 1, y - 1, w + 2, h + 2, border || '#0a0814'); R(cx - (w >> 1), y, w, h, '#14102a'); R(cx - (w >> 1), y, w, 1, '#3a2f55'); }
  function coin(x, y) { R(x, y, 5, 5, '#14183a'); R(x + 1, y, 3, 5, '#ffd23f'); R(x, y + 1, 5, 3, '#ffd23f'); R(x + 1, y + 1, 1, 1, '#fff6a8'); }
  function lockIc(cx, y) { R(cx - 3, y, 7, 5, '#ffd23f'); R(cx - 3, y, 7, 1, '#fff6a8'); R(cx - 2, y - 3, 1, 3, '#cfd6e6'); R(cx + 2, y - 3, 1, 3, '#cfd6e6'); R(cx - 1, y - 4, 3, 1, '#cfd6e6'); R(cx, y + 2, 1, 2, '#14102a'); }
  function lockedLevel(info) {
    soil(info.n - 1);
    plate(84, 9, 84, 26); lockIc(84, 14);
    txtC('B' + info.n + ' ' + info.short, 84, 22, '#ffd98a', null);
    txtC('UNLOCKS AT LV ' + info.unlock, 84, 28, '#9fb0ff', null);
  }
  function waitLevel(info) {
    soil(info.n - 1);
    plate(84, 10, 96, 22);
    txtC('B' + info.n + ' ' + info.short, 84, 14, '#cfd8ff', null);
    txtC('DIG ' + info.prev + ' FIRST', 84, 22, '#ff9b9b', null);
  }
  function digLevel(info) {
    soil(info.n - 1);
    var pu = 0.55 + 0.45 * Math.sin(T * 4);
    A(0.5 + pu * 0.4); R(58, 6, 52, 32, '#3ddc84'); A(1);
    plate(84, 8, 50, 28, '#3ddc84');
    txtC('B' + info.n + ' ' + info.short, 84, 11, '#fff', null);
    txtC('TAP TO DIG', 84, 19, '#6dff8f', null);
    coin(70, 27); txt(SE.fmt(info.dig), 77, 28, '#ffe26a', null);
    // pickaxes either side
    [-1, 1].forEach(function (d) { var px = d < 0 ? 28 : 140, sw = Math.floor(T * 3) % 2; R(px, 20 + sw, 1, 14, '#8a5a34'); R(px - 4 + sw * d, 18 + sw, 9, 2, '#cfd6e6'); P(px - 4 + sw * d, 20 + sw, '#8a93ad'); P(px + 4 + sw * d, 20 + sw, '#8a93ad'); });
  }
  function dugLevel(info) {
    shell('#2f2b3d', '#2a2638', '#25212f', '#3a3550');
    for (var x = 20; x < W; x += 40) { R(x, 7, 5, 31, '#4a4660'); for (var r = 10; r < 36; r += 6) R(x - 1, r, 7, 1, '#8a5a34'); }   // bare pillars with rebar
    R(10, 7, 1, 6, '#222'); R(9, 13, 3, 3, '#ffe9a8'); A(0.12); R(2, 14, 18, 22, '#ffe9a8'); A(1);
    R(100, 7, 1, 6, '#222'); R(99, 13, 3, 3, '#ffe9a8'); A(0.12); R(92, 14, 18, 22, '#ffe9a8'); A(1);
    R(4, 34, 14, 4, '#8a6a3a'); R(6, 30, 10, 4, '#a88a52'); R(138, 36, 20, 2, '#6a5a3a'); R(142, 32, 12, 4, '#8a7a56');
    for (var m = 0; m < 6; m++) P((m * 29 + Math.floor(T * 6)) % W, 14 + (m * 5) % 20, 'rgba(216,205,176,0.5)');       // dust motes
    var pu = 0.55 + 0.45 * Math.sin(T * 4);
    A(0.4 + pu * 0.4); R(53, 10, 62, 26, '#3ddc84'); A(1);
    plate(84, 8, 60, 28, '#3ddc84');
    txtC('B' + info.n + ' ' + info.short, 84, 11, '#fff', null);
    txtC('TAP TO BUILD', 84, 19, '#6dff8f', null);
    coin(70, 27); txt(SE.fmt(info.cost), 77, 28, '#ffe26a', null);
  }

  var FACILITY = { B1: parking, B2: storage, B3: mall, B4: utilities, B5: metroStation };
  function building(id, info) {
    var frac = Math.max(0, Math.min(1, info.frac));
    // the finished level rises from the floor while scaffolding surrounds it
    shell('#2a2638', '#252132', '#221e2d', '#35304a');
    var rise = Math.floor(H * frac);
    if (rise > 0) {
      c.save(); c.beginPath(); c.rect(ox, oy + H - rise, W, rise); c.clip();
      FACILITY[id](1);
      c.restore();
      A(0.18); R(0, H - rise, W, 1, '#fff'); A(1);
    }
    // scaffolding + cross braces
    for (var x = 2; x < W; x += 30) { R(x, 4, 2, 40, '#e0a020'); R(x, 4, 1, 40, '#ffc84a'); }
    for (var y = 8; y < 40; y += 10) R(0, y, W, 2, '#c98a14');
    for (var b = 0; b < 5; b++) for (var q = 0; q < 10; q++) { P(2 + b * 30 + q * 3, 10 + q * 3 - (q > 9 ? 0 : 0), '#c98a14'); }
    R(0, 38, W, 6, '#3a3550'); R(0, 38, W, 1, '#5a5478');
    // workers: hammer, welder with sparks, and a jackhammer worker
    var wk = look('uw1', 'worker'), wk2 = look('uw2', 'worker'), wk3 = look('uw3', 'worker');
    art.person(c, ox + 30 + Math.floor(Math.sin(T * 0.6) * 12 + 12), oy + 38, wk, T, 1, 'hammer');
    art.person(c, ox + 100, oy + 28, wk2, T, -1, 'hammer');
    art.person(c, ox + 138 - Math.floor(Math.sin(T * 0.5) * 10 + 10), oy + 38, wk3, T, -1, 'hammer');
    if (fl(9)) { for (var s = 0; s < 4; s++) P(98 + Math.floor(hsh(Math.floor(T * 9) + s) * 6), 24 + Math.floor(hsh(Math.floor(T * 9) + s * 3) * 6), s % 2 ? '#fff6a8' : '#ffb347'); }
    // hazard sign, beacon, progress bar and time left
    R(70, 14, 26, 9, '#ffd23f'); R(70, 14, 26, 1, '#222'); R(70, 22, 26, 1, '#222'); for (var z = 0; z < 12; z++) R(71 + z * 2, 15, 1, 7, '#222');
    var label = SE.fmtTime(info.secs).replace(/ /g, '');
    R(73, 16, art.textW(label) + 3, 5, '#222'); txt(label, 74, 16, '#fff', null);
    R(160, 6, 5, 4, fl(2) ? '#ff9b3d' : '#7a3b00'); if (fl(2)) { A(0.25); R(154, 2, 17, 14, '#ff9b3d'); A(1); }
    R(4, 41, W - 8, 2, '#111428'); R(4, 41, Math.max(1, Math.floor((W - 8) * frac)), 2, '#4ed48a');
    txt('B' + info.n, 4, 6, '#ffd23f');
  }

  /* ---------------- public: draw one level ----------------
     info = { id, n, short, state, lv, closed, inc, upkeep, frac, secs, dig, cost, unlock, prev } */
  U.draw = function (ctx, info, x, y, t, dt) {
    c = ctx; ox = x; oy = y + 2; T = t; DT = dt || 0;
    var id = info.id, st = info.state;
    if (st === 'locked') lockedLevel(info);
    else if (st === 'wait') waitLevel(info);
    else if (st === 'dig') digLevel(info);
    else if (st === 'dug') dugLevel(info);
    else if (st === 'building') building(id, info);
    else {
      FACILITY[id](info.lv);
      // tags, like the tower rooms: level badge bottom-left, income chip top-left
      R(2, 4, art.textW('B' + info.n) + 4, 7, '#14102a'); txt('B' + info.n, 4, 5, '#ffd23f', null);
      if (info.inc > 0 && !info.closed) {
        var tx = '+' + SE.fmt(info.inc), w = art.textW(tx) + 9, cx0 = 18;
        R(cx0, 4, w, 8, '#14183a'); R(cx0 + 1, 5, w - 2, 6, '#232a5c'); R(cx0 + 2, 6, 3, 3, '#ffd23f'); P(cx0 + 2, 6, '#fff6a8'); txt(tx, cx0 + 6, 6, '#9bffb0', '#0a0c1e');
      }
      if (info.lv > 1) { var lt = 'L' + info.lv, lw = art.textW(lt) + 3; R(2, 34, lw, 7, '#14183a'); txt(lt, 3, 35, '#ffd23f', null); }
      if (info.closed) {
        A(0.62); R(0, 0, W, H, '#0a0c1e'); A(1);
        R(50, 14, 68, 18, '#14102a'); R(51, 15, 66, 16, fl(2) ? '#7a1f1f' : '#5a1020');
        txtC('CLOSED', 84, 18, '#ff8a8a', null); txtC('NO COINS FOR UPKEEP', 84, 25, '#ffd0d0', null);
      }
    }
    // dirt falling away after a dig
    var rv = U.reveal[id];
    if (rv > 0 && st !== 'locked' && st !== 'wait' && st !== 'dig') {
      U.reveal[id] = rv - (dt || 0);
      var f = Math.max(0, rv / 1.4), hh = Math.floor(H * f);
      c.save(); c.beginPath(); c.rect(ox, oy + H - hh, W, hh); c.clip(); soil(info.n - 1); c.restore();
      R(0, H - hh - 1, W, 1, '#6a5a3a');
    }
  };
})(window.SE);
