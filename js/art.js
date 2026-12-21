'use strict';
/* Skyline Empire - procedural pixel art: room interiors, people, tiny font, icons.
   Everything is drawn with filled rectangles on a low-res canvas (no image files needed). */
(function (SE) {
  var art = SE.art = {};
  var c, ox, oy, T = 0;
  function R(x, y, w, h, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, w, h); }
  function P(x, y, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, 1, 1); }
  function A(a) { c.globalAlpha = a; }
  function glow(x, y, w, h, col, a) { c.globalAlpha = a; c.fillStyle = col; c.fillRect(ox + x, oy + y, w, h); c.globalAlpha = 1; }
  function fl(period, ph) { return Math.floor(T * period + (ph || 0)) % 2 === 0; }

  // default sky (night) - view.js updates it every frame
  SE.sky = { top: '#0b1033', bot: '#243a7a', win: '#16245a', win2: '#2c4a9a', night: 1, stars: 1 };

  /* ---------------- tiny 3x5 font ---------------- */
  var GL = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001010010',
    '8': '111101111101111', '9': '111101111001111', '+': '000010111010000', '.': '000000000000010',
    '/': '001001010100100', 'K': '101101110101101', 'M': '101111111101101', 'B': '110101110101110',
    'T': '111010010010010', 'Q': '111101101111001', 'a': '000011101111101', 'i': '010000010010010',
    's': '111100111001111', 'S': '111100111001111', 'x': '000101010101000', 'L': '100100100100111',
    'v': '000101101101010', '!': '010010010000010', ':': '000010000010000', '%': '101001010100101',
    'm': '000111111101101', 'h': '100100110101101', 'H': '101101111101101', 'D': '110101101101110',
    'p': '000110101110100', 'c': '000011100100011', 'o': '000010101101010', 'N': '111101101101101',
    'F': '111100110100100', '-': '000000111000000', ' ': '000000000000000', 'e': '011101111100011',
    'r': '000110100100100', 'd': '001001011101011', 'n': '000110101101101', 'u': '000101101101011',
    'g': '011101011001110', 'b': '100100110101110', 'l': '110010010010111', 'y': '101101011001110',
    't': '010111010010011', 'f': '011100110100100', 'w': '000101101111101', 'k': '100101110101101',
    'A': '010101111101101', 'C': '011100100100011', 'E': '111100110100111', 'G': '011100101101011',
    'I': '111010010010111', 'J': '001001001101010', 'O': '010101101101010', 'P': '110101110100100',
    'R': '110101110101101', 'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101',
    'X': '101101010101101', 'Y': '101101010010010', 'Z': '111001010100111', 'z': '000111010100111',
    'j': '001000001101010', 'q': '011101011001001'
  };
  art.textW = function (s) { return s.length * 4 - 1; };
  art.text = function (ctx, s, x, y, col, shadow) {
    s = String(s);
    for (var pass = shadow ? 0 : 1; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? shadow : col;
      var off = pass === 0 ? 1 : 0, cx = x;
      for (var i = 0; i < s.length; i++) {
        var g = GL[s[i]] || GL[' '];
        for (var k = 0; k < 15; k++) if (g[k] === '1') ctx.fillRect(cx + (k % 3) + off, y + ((k / 3) | 0) + off, 1, 1);
        cx += 4;
      }
    }
  };

  /* ---------------- people ---------------- */
  var SKINS = ['#ffd2a8', '#f2b184', '#d99467', '#a96a45', '#7a4a2e'];
  var HAIRS = ['#2b1d14', '#5a3920', '#a86a2d', '#e8c25a', '#d24a4a', '#1b1b2e', '#8a8aa0'];
  var SHIRTS = ['#e8505b', '#3fa7ff', '#4ed48a', '#ffcd3c', '#b07bff', '#ff8a3d', '#f4f4f8', '#36c9c0', '#ff6fb1'];
  var PANTS = ['#2e3a6b', '#3a3a4a', '#5a3b22', '#1f4f6b', '#4a2f5e'];
  art.newLook = function (kind) {
    var r = Math.random;
    var p = {
      skin: SKINS[(r() * SKINS.length) | 0], hair: HAIRS[(r() * HAIRS.length) | 0],
      shirt: SHIRTS[(r() * SHIRTS.length) | 0], pants: PANTS[(r() * PANTS.length) | 0], ph: r() * 4
    };
    if (kind === 'worker') { p.shirt = '#ff8a1f'; p.hat = '#ffd23f'; }
    if (kind === 'chef') { p.shirt = '#f7f7f7'; p.hat = '#ffffff'; }
    if (kind === 'suit') { p.shirt = '#2d3a5e'; p.pants = '#252a45'; }
    if (kind === 'sport') { p.shirt = ['#ff4d6d', '#2ec4b6', '#ffbf1f'][(r() * 3) | 0]; p.pants = '#22223a'; }
    return p;
  };
  // x = center, fy = ground line; pose: stand walk run sit type lift play hammer
  art.person = function (ctx, x, fy, p, t, dir, pose) {
    x = Math.round(x); fy = Math.round(fy);
    var walk = pose === 'walk' || pose === 'run';
    var fr = walk ? (Math.floor(t * (pose === 'run' ? 11 : 6) + p.ph) & 1) : 0;
    var sit = pose === 'sit' || pose === 'type';
    var drop = sit ? 1 : 0;               // seated people are slightly lower
    var bob = (walk && fr) ? 0 : 0;
    var hy = fy - 10 + drop + bob;
    function px(xx, yy, w, h, col) { ctx.fillStyle = col; ctx.fillRect(xx, yy, w, h); }
    // legs
    if (sit) {
      px(x - 1, fy - 2, 2, 1, p.pants);
      px(dir > 0 ? x + 1 : x - 3, fy - 2, 3, 1, p.pants);
      px(dir > 0 ? x + 2 : x - 3, fy - 1, 1, 1, p.pants);
      px(dir > 0 ? x + 2 : x - 4, fy - 1, 2, 1, '#222');
    } else if (walk) {
      px(x - 1, fy - 3, 1, fr ? 2 : 3, p.pants); px(x, fy - 3, 1, fr ? 3 : 2, p.pants);
      px(x - 1, fy - (fr ? 1 : 1), 1, 1, '#222'); px(x, fy - 1, 1, 1, '#222');
      if (fr) px(x - 1 + dir, fy - 1, 1, 1, '#222');
    } else {
      px(x - 1, fy - 3, 1, 3, p.pants); px(x, fy - 3, 1, 3, p.pants);
      px(x - 1, fy - 1, 1, 1, '#222'); px(x, fy - 1, 1, 1, '#222');
    }
    // torso
    px(x - 2, fy - 6 + drop, 4, 3, p.shirt);
    px(x - 2, fy - 4 + drop, 4, 1, 'rgba(0,0,0,0.18)');
    // arms
    var ay = fy - 6 + drop;
    if (pose === 'type') { px(x + dir * 2, ay + 1, 2, 1, p.skin); }
    else if (pose === 'lift') { px(x - 3, ay - 3, 1, 4, p.skin); px(x + 2, ay - 3, 1, 4, p.skin); px(x - 4, ay - 4, 10, 1, '#cfd6e6'); px(x - 5, ay - 5, 2, 3, '#444'); px(x + 5, ay - 5, 2, 3, '#444'); }
    else if (pose === 'play') { px(x + dir * 2, ay - 1 + (Math.floor(t * 6 + p.ph) & 1), 1, 3, p.skin); }
    else if (pose === 'hammer') { var up = Math.floor(t * 5 + p.ph) & 1; px(x + dir * 2, ay - (up ? 2 : 0), 1, 3, p.skin); px(x + dir * 2 - (dir < 0 ? 1 : 0), ay - (up ? 3 : 1), 2, 1, '#8a8aa0'); }
    else if (walk) { px(x - 3 + (fr ? 0 : 1), ay + 1, 1, 2, p.shirt); px(x + 2 - (fr ? 0 : 1), ay + 1, 1, 2, p.shirt); }
    else { px(x - 3, ay + 1, 1, 2, p.shirt); px(x + 2, ay + 1, 1, 2, p.shirt); }
    // head
    px(x - 2, hy + 1, 4, 3, p.skin);
    px(x - 2, hy, 4, 1, p.hair);
    if (dir > 0) { px(x - 2, hy + 1, 1, 2, p.hair); px(x + 1, hy + 2, 1, 1, '#1b1b2e'); }
    else { px(x + 1, hy + 1, 1, 2, p.hair); px(x - 2, hy + 2, 1, 1, '#1b1b2e'); }
    if (p.hat) { px(x - 2, hy - 1, 4, 2, p.hat); px(x - 3, hy + 1, 6, 1, p.hat); }
  };

  /* ---------------- shared room helpers ---------------- */
  function base(wall, stripe, floorCol, floorTop, trim) {
    R(0, 0, 56, 3, '#262a47'); R(0, 3, 56, 1, '#3c4270');
    R(0, 4, 56, 36, wall);
    if (stripe) for (var x = 3; x < 56; x += 5) R(x, 4, 1, 33, stripe);
    R(0, 36, 56, 4, trim || 'rgba(0,0,0,0.22)');
    R(0, 40, 56, 4, floorCol); R(0, 40, 56, 1, floorTop);
    R(0, 0, 1, 44, '#1b1e36'); R(55, 0, 1, 44, '#1b1e36');
  }
  function lamp(x, col) {
    R(x - 1, 3, 3, 1, '#ffeaa8'); R(x - 2, 4, 5, 1, col || '#ffe08a');
    glow(x - 8, 4, 17, 26, col || '#ffe9a8', 0.09);
  }
  function win(x, y, w, h) {
    R(x - 1, y - 1, w + 2, h + 2, '#e9eef8');
    R(x, y, w, h, SE.sky.win); R(x, y + (h >> 1), w, h - (h >> 1), SE.sky.win2);
    if (SE.sky.stars > 0.3) { P(x + 2, y + 2, '#fff'); P(x + w - 4, y + 4, '#cfe'); P(x + (w >> 1), y + 1, '#fff'); }
    else { R(x + 2, y + 2, 4, 1, '#fff'); R(x + 3, y + 1, 2, 1, '#fff'); }
    R(x + (w >> 1), y, 1, h, '#e9eef8'); R(x, y + (h >> 1), w, 1, '#e9eef8');
    R(x - 2, y + h + 1, w + 4, 1, '#b9c2d8');
  }
  function plant(x, y) {
    R(x, y + 5, 5, 4, '#b5651d'); R(x + 1, y + 9 - 0, 3, 0, '#000');
    R(x + 2, y, 1, 5, '#2f9e44'); R(x, y + 1, 2, 2, '#3fc15a'); R(x + 3, y + 2, 2, 2, '#3fc15a'); R(x + 1, y - 1, 3, 2, '#52d870');
  }
  function frame(x, y, w, h, inner) { R(x, y, w, h, '#f0d28a'); R(x + 1, y + 1, w - 2, h - 2, inner); }
  function stars(lv) { // level decor: gold trim at 3+, extra lights at 6+, crown at 10
    if (lv >= 3) R(1, 4, 54, 1, '#e8c25a');
    if (lv >= 6) { for (var i = 0; i < 4; i++) P(8 + i * 13, 5, fl(2, i) ? '#fff6b0' : '#ffd23f'); }
    if (lv >= 10) { R(26, 5, 4, 2, '#ffd23f'); P(26, 4, '#ffd23f'); P(29, 4, '#ffd23f'); }
  }

  /* ---------------- room interiors ---------------- */
  var rm = {}, fr = {};

  rm.apartment = function (lv) {
    base('#506fc2', '#5878cc', '#6a4a30', '#8c6542');
    lamp(28); win(34, 9, 15, 13);
    frame(6, 9, 9, 7, '#6fcf97'); P(9, 12, '#fff'); R(11, 11, 3, 3, '#2f9e66');
    R(3, 27, 3, 13, '#5c3720'); R(4, 36, 24, 4, '#6b4226'); R(6, 32, 22, 4, '#f4f4fa'); R(13, 32, 15, 4, '#3b82f6'); R(13, 32, 15, 1, '#6aa5ff');
    R(6, 30, 6, 3, '#fff'); R(6, 31, 6, 1, '#dde');
    R(31, 34, 8, 6, '#5c3720'); R(31, 34, 8, 1, '#7a4a2a'); R(33, 31, 4, 3, '#ffd966'); glow(29, 26, 12, 12, '#ffe9a8', 0.18);
    R(40, 38, 13, 2, '#d94f5c'); R(40, 38, 13, 1, '#ff7a85');
    stars(lv);
    if (lv >= 4) plant(46, 31);
  };
  rm.family = function (lv) {
    base('#c98f56', '#d19a62', '#7a5232', '#9a6c43');
    lamp(14); win(5, 9, 13, 12);
    R(5, 33, 24, 7, '#7b4cc9'); R(5, 29, 24, 6, '#9468e0'); R(3, 31, 3, 9, '#6a3eb5'); R(28, 31, 3, 9, '#6a3eb5');
    R(8, 31, 6, 4, '#b894f2'); R(16, 31, 6, 4, '#b894f2');
    R(34, 24, 17, 11, '#1d1d2b'); R(35, 25, 15, 9, fl(3, 0) ? '#5fd0ff' : (fl(3, 1) ? '#ff9ab0' : '#9bff8a'));
    R(33, 35, 19, 5, '#6a4426'); R(40, 21, 3, 3, '#222');
    R(34, 6, 16, 8, '#6a4426'); R(35, 7, 14, 6, '#f4e6b0'); R(37, 8, 4, 4, '#e8505b'); R(42, 8, 5, 4, '#4a90e2');
    R(31, 38, 3, 2, '#ffcd3c'); R(32, 37, 1, 1, '#e8505b');
    R(18, 38, 14, 2, '#3fa7a0');
    stars(lv);
    if (lv >= 4) plant(47, 31);
  };
  rm.hotel = function (lv) {
    base('#8a2f42', '#963a4d', '#4a1d27', '#6a2b39', 'rgba(0,0,0,0.3)');
    R(1, 4, 54, 1, '#e8c25a'); R(1, 35, 54, 1, '#e8c25a');
    lamp(40, '#ffd68a'); win(36, 9, 15, 13);
    R(3, 27, 3, 13, '#e8c25a'); R(4, 35, 26, 5, '#5a3a1a'); R(6, 31, 24, 5, '#fff'); R(12, 31, 18, 5, '#e8c25a'); R(12, 31, 18, 1, '#fff0a8');
    R(6, 29, 6, 3, '#fff'); R(14, 33, 14, 1, '#c9a23c');
    frame(8, 9, 12, 8, '#2b2f6b'); R(10, 11, 8, 4, '#3fa7ff'); R(12, 12, 4, 2, '#ffd23f');
    R(33, 32, 9, 8, '#8a5a34'); R(33, 32, 9, 1, '#a8733f'); R(36, 30, 3, 2, '#5a3920'); R(33, 35, 9, 1, '#5a3920');
    R(44, 22, 7, 5, '#fff'); R(45, 23, 5, 1, '#d33'); R(45, 25, 3, 1, '#999');
    R(45, 34, 7, 6, '#4a2d1c'); R(47, 31, 3, 3, '#ffd966'); glow(43, 28, 12, 10, '#ffe9a8', 0.16);
    stars(lv);
  };
  rm.office = function (lv) {
    base('#7a8fae', '#8499b8', '#46506b', '#5d6888');
    R(8, 3, 14, 2, '#f4f8ff'); R(34, 3, 14, 2, '#f4f8ff'); glow(4, 4, 22, 28, '#e8f4ff', 0.07); glow(30, 4, 22, 28, '#e8f4ff', 0.07);
    win(23, 9, 11, 10);
    R(40, 9, 7, 7, '#fff'); R(41, 10, 5, 5, '#e9eef8'); R(43, 11, 1, 3, '#222'); R(43, 13, 2, 1, '#222');
    R(5, 11, 12, 8, '#e9eef8'); R(6, 12, 10, 6, '#f6fbff'); R(7, 14, 3, 1, '#e8505b'); R(11, 15, 3, 1, '#3b82f6'); R(7, 16, 6, 1, '#4ed48a');
    R(49, 26, 5, 14, '#cfe8ff'); R(49, 26, 5, 3, '#9ccaf0'); R(50, 40, 3, 0, '#fff');
    // chairs
    R(14, 34, 6, 2, '#2d3a5e'); R(19, 27, 2, 8, '#2d3a5e'); R(16, 36, 1, 4, '#222'); R(39, 34, 6, 2, '#2d3a5e'); R(38, 27, 2, 8, '#2d3a5e'); R(41, 36, 1, 4, '#222');
    plant(26, 31);
    stars(lv);
  };
  fr.office = function (lv) {
    R(4, 32, 18, 2, '#c8a46a'); R(5, 34, 2, 6, '#8a6a3a'); R(19, 34, 2, 6, '#8a6a3a');
    R(5, 26, 7, 5, '#222'); R(6, 27, 5, 3, fl(2, 0) ? '#5fd0ff' : '#9be8ff'); R(7, 31, 3, 1, '#555');
    R(36, 32, 16, 2, '#c8a46a'); R(37, 34, 2, 6, '#8a6a3a'); R(49, 34, 2, 6, '#8a6a3a');
    R(46, 26, 7, 5, '#222'); R(47, 27, 5, 3, fl(2, 1) ? '#5fd0ff' : '#a8ffb8'); R(48, 31, 3, 1, '#555');
  };
  rm.cafe = function (lv) {
    base('#9c6238', '#a96e42', '#5a3a22', '#7a5030');
    for (var i = 0; i < 3; i++) { R(10 + i * 18, 4, 1, 5, '#222'); R(8 + i * 18, 9, 5, 3, '#ffd23f'); glow(5 + i * 18, 12, 11, 14, '#ffe9a8', 0.1); }
    R(4, 12, 20, 10, '#1f4d3a'); R(4, 12, 20, 1, '#6a4426'); R(4, 21, 20, 1, '#6a4426'); R(6, 14, 8, 1, '#e8f4ee'); R(6, 16, 12, 1, '#e8f4ee'); R(6, 18, 6, 1, '#ffd23f');
    win(34, 8, 15, 11); R(33, 4, 17, 3, '#e8505b'); R(36, 4, 3, 3, '#fff'); R(42, 4, 3, 3, '#fff'); R(48, 4, 2, 3, '#fff');
    // tables
    R(35, 31, 8, 1, '#e8d2a8'); R(38, 32, 2, 8, '#5a3920'); R(36, 39, 6, 1, '#5a3920'); R(37, 29, 2, 2, '#fff');
    R(46, 31, 7, 1, '#e8d2a8'); R(48, 32, 2, 8, '#5a3920');
    plant(52, 30);
    stars(lv);
  };
  fr.cafe = function (lv) {
    R(3, 30, 22, 10, '#6a4426'); R(3, 30, 22, 2, '#e8d2a8'); R(3, 36, 22, 1, '#4a2d1c');
    R(6, 24, 6, 6, '#b8c0d0'); R(6, 24, 6, 2, '#e8505b'); R(8, 27, 2, 2, '#4a2d1c'); P(7, 25, fl(2, 0) ? '#6f6' : '#fff');
    R(15, 27, 3, 3, '#fff'); R(19, 28, 3, 2, '#e8c25a');
    if (fl(1.2, 0)) { P(8, 22, 'rgba(255,255,255,0.7)'); P(9, 20, 'rgba(255,255,255,0.5)'); } else { P(9, 22, 'rgba(255,255,255,0.7)'); P(8, 20, 'rgba(255,255,255,0.5)'); }
  };
  rm.fastfood = function (lv) {
    base('#e9b724', '#f0c43c', '#5e5e6e', '#80809a', 'rgba(0,0,0,0.18)');
    R(0, 12, 56, 3, '#d93a3a'); R(0, 15, 56, 1, '#fff');
    R(6, 3, 14, 3, '#fff6c8'); glow(2, 6, 22, 22, '#fff', 0.08);
    // menu sign
    R(4, 17, 22, 10, '#2a2a3a'); R(5, 18, 20, 8, '#3a3a52');
    R(7, 19, 6, 6, '#d98a2a'); R(7, 19, 6, 2, '#f4b84a'); R(7, 22, 6, 1, '#4ed48a'); R(7, 23, 6, 1, '#8a3a1a'); R(7, 24, 6, 1, '#f4b84a');
    R(15, 20, 8, 1, '#fff'); R(15, 22, 8, 1, '#ffd23f'); R(15, 24, 6, 1, '#fff');
    // burger neon
    var on = fl(2, 0);
    R(35, 6, 14, 10, '#2a2a3a'); R(37, 8, 10, 3, on ? '#f4b84a' : '#c98a2a'); R(37, 11, 10, 1, '#4ed48a'); R(37, 12, 10, 2, on ? '#a8481e' : '#80361a'); R(37, 14, 10, 1, '#f4b84a');
    win(36, 20, 14, 9);
    // stools
    R(32, 34, 5, 2, '#d93a3a'); R(34, 36, 1, 4, '#999'); R(43, 34, 5, 2, '#d93a3a'); R(45, 36, 1, 4, '#999');
    stars(lv);
  };
  fr.fastfood = function (lv) {
    R(3, 31, 26, 9, '#f2f2f6'); R(3, 31, 26, 2, '#d93a3a'); R(3, 36, 26, 1, '#cfd0d8'); R(3, 38, 26, 2, '#d93a3a');
    R(18, 26, 6, 5, '#444'); R(19, 27, 4, 2, '#5fd0ff'); R(10, 28, 4, 3, '#ffd23f'); R(11, 27, 2, 1, '#e8505b');
    if (fl(2, 0)) { P(8, 28, 'rgba(255,200,100,.8)'); }
  };
  rm.restaurant = function (lv) {
    base('#5c1f35', '#6a2840', '#3a1624', '#5a2438', 'rgba(0,0,0,0.3)');
    R(1, 4, 54, 1, '#e8c25a'); R(1, 36, 54, 1, '#e8c25a');
    // chandelier
    R(27, 3, 1, 3, '#e8c25a'); R(20, 6, 15, 1, '#e8c25a'); for (var i = 0; i < 4; i++) { P(21 + i * 4, 5, '#fff3b0'); P(21 + i * 4, 4, fl(3, i) ? '#ffd23f' : '#fff3b0'); }
    glow(14, 6, 28, 26, '#ffe9a8', 0.1);
    // wine shelf
    R(3, 11, 16, 14, '#3a1624'); R(4, 12, 14, 12, '#2a0f1a'); for (var j = 0; j < 6; j++) { R(5 + j * 2, 14, 1, 4, '#3a8a4a'); R(5 + j * 2, 19, 1, 4, '#b02a4a'); }
    R(4, 18, 14, 1, '#6a4426');
    win(38, 10, 12, 10);
    // table cloth tables
    R(22, 31, 12, 2, '#fff'); R(27, 33, 2, 7, '#ccc'); R(25, 29, 2, 2, '#ff6a6a'); P(30, 28, fl(3, 0) ? '#ffd23f' : '#ff9a3c'); R(30, 29, 1, 2, '#fff');
    R(40, 31, 12, 2, '#fff'); R(45, 33, 2, 7, '#ccc'); R(48, 29, 2, 2, '#ff6a6a');
    stars(lv);
  };
  fr.restaurant = function (lv) {
    R(4, 32, 14, 8, '#7a3a4a'); R(4, 32, 14, 2, '#e8c25a'); R(6, 28, 2, 4, '#cfd6e6'); R(10, 29, 3, 3, '#fff');
  };
  rm.gym = function (lv) {
    base('#34407a', '#3c4a8a', '#2a2a3a', '#444460');
    R(3, 3, 12, 2, '#f4f8ff'); R(36, 3, 12, 2, '#f4f8ff');
    // mirror
    R(26, 8, 24, 20, '#9ccaf0'); R(27, 9, 22, 18, '#bfe2ff'); R(30, 9, 3, 18, 'rgba(255,255,255,0.35)'); R(36, 9, 2, 18, 'rgba(255,255,255,0.2)');
    R(5, 8, 14, 9, '#ff4d6d'); R(6, 9, 12, 7, '#2a2a3a'); R(8, 11, 8, 1, '#fff'); R(8, 13, 5, 1, '#ffd23f');
    // dumbbell rack
    R(44, 31, 9, 9, '#555'); R(45, 32, 7, 2, '#888'); for (var i = 0; i < 4; i++) { R(45 + i * 2, 32, 1, 2, '#ffd23f'); R(45 + i * 2, 36, 1, 2, '#e8505b'); }
    stars(lv);
  };
  fr.gym = function (lv) {
    // treadmill
    R(4, 36, 16, 3, '#2a2a3a'); R(4, 38, 16, 2, '#555'); var o = Math.floor(T * 8) % 4;
    for (var i = 0; i < 4; i++) R(5 + ((i * 4 + o) % 16), 36, 1, 1, '#777');
    R(17, 26, 2, 11, '#888'); R(15, 25, 6, 3, '#222'); R(16, 26, 4, 1, '#5fd0ff');
    // bench
    R(26, 36, 14, 2, '#444'); R(27, 38, 2, 2, '#333'); R(37, 38, 2, 2, '#333');
  };
  rm.arcade = function (lv) {
    base('#1a1040', '#221656', '#151030', '#2a1f60', 'rgba(0,0,0,0.3)');
    var hue = Math.floor(T * 2) % 2;
    R(0, 6, 56, 1, hue ? '#ff3fa4' : '#3fe8ff'); R(0, 8, 56, 1, hue ? '#3fe8ff' : '#ff3fa4');
    glow(0, 6, 56, 20, '#ff3fa4', 0.05);
    // cabinets
    var cols = ['#e8505b', '#3b82f6', '#4ed48a'];
    for (var i = 0; i < 3; i++) {
      var x = 3 + i * 12;
      R(x, 17, 10, 23, cols[i]); R(x, 17, 10, 2, 'rgba(255,255,255,0.3)'); R(x + 1, 20, 8, 7, '#0a0a1a');
      var sc = ['#5fd0ff', '#ffd23f', '#ff6fb1', '#9bff8a'][(Math.floor(T * 3 + i * 1.7)) % 4];
      R(x + 2, 21, 6, 5, sc); R(x + 3, 22 + (Math.floor(T * 4 + i) % 3), 2, 1, '#000'); R(x + 1, 29, 8, 3, '#1a1a2e'); R(x + 3, 30, 2, 2, '#ff3f3f'); R(x + 6, 30, 1, 1, '#ffd23f');
    }
    // claw machine
    R(41, 16, 12, 24, '#9b4bd6'); R(42, 18, 10, 13, '#bfe8ff'); R(42, 18, 10, 13, 'rgba(255,255,255,0.18)');
    R(46, 18, 1, 3 + (Math.floor(T * 1.5) % 4), '#ddd'); R(45, 21 + (Math.floor(T * 1.5) % 4), 3, 1, '#ddd');
    R(43, 28, 3, 3, '#ff6fb1'); R(47, 27, 4, 4, '#ffd23f'); R(42, 32, 10, 5, '#2a1a4a'); R(44, 33, 2, 2, '#ff3f3f');
    stars(lv);
  };
  rm.generator = function (lv) {
    base('#4c5262', '#545a6c', '#33363f', '#4a4e5c', 'rgba(0,0,0,0.3)');
    for (var i = 0; i < 14; i++) { R(i * 4, 36, 2, 4, '#ffd23f'); }
    // engine
    R(5, 22, 26, 16, '#e88a1a'); R(5, 22, 26, 3, '#ffb347'); R(5, 35, 26, 3, '#b8640a');
    for (var k = 0; k < 4; k++) { var pump = Math.floor(Math.sin(T * 8 + k) * 1.5 + 1.5); R(8 + k * 6, 16 + pump, 4, 6 - pump, '#9aa3b8'); R(8 + k * 6, 16 + pump, 4, 1, '#d0d6e6'); }
    R(33, 24, 6, 14, '#cfd6e6'); R(34, 25, 4, 3, '#5fd0ff'); R(34, 30, 4, 1, '#888');
    // exhaust
    R(44, 4, 4, 34, '#6a707f'); R(43, 4, 6, 2, '#888');
    var sm = (T * 2) % 4; for (var s = 0; s < 3; s++) { var yy = 4 - ((sm + s * 1.3) % 4); A(0.35); R(45 + (s % 2), 6 + yy * 0, 0, 0, '#fff'); A(1); }
    // sparks / light
    R(10, 11, 18, 8, '#222'); var on = fl(4, 0);
    // bolt sign
    R(8, 6, 14, 10, '#222'); R(9, 7, 12, 8, '#ffd23f'); R(14, 8, 3, 3, '#222'); R(12, 11, 4, 1, '#222'); R(13, 12, 3, 2, '#222'); P(15, 14, '#222');
    R(48, 30, 6, 10, '#d33'); R(48, 32, 6, 1, '#fff'); R(48, 36, 6, 1, '#fff');
    if (on) glow(5, 22, 26, 16, '#fff', 0.05);
  };
  rm.solar = function (lv) {
    base('#243357', '#2b3d66', '#1c2438', '#303c5a');
    R(2, 8, 10, 10, '#ffd23f'); A(0.2); R(0, 6, 14, 14, '#ffd23f'); A(1);
    for (var i = 0; i < 3; i++) {
      var x = 8 + i * 15;
      R(x, 20, 13, 9, '#2a4a9a'); R(x, 20, 13, 1, '#6a9aff');
      for (var j = 1; j < 4; j++) R(x + j * 3, 20, 1, 9, '#16286a'); R(x, 24, 13, 1, '#16286a');
      R(x + 5, 29, 3, 6, '#888'); R(x + 2, 35, 9, 1, '#666');
      if (fl(2, i)) P(x + 2 + i * 3, 22, '#fff');
    }
    R(4, 34, 8, 6, '#3a4a6a'); for (var b = 0; b < 3; b++) R(5 + b * 2, 35, 1, 4, fl(1.5, b) ? '#4ed48a' : '#2a8a5a');
    R(45, 33, 8, 7, '#222'); R(46, 34, 6, 3, fl(2, 0) ? '#4ed48a' : '#2a8a5a');
    stars(lv);
  };
  rm.watertank = function (lv) {
    base('#356a8c', '#3d7598', '#2a4a60', '#3d6a88', 'rgba(0,0,0,0.3)');
    R(6, 8, 26, 31, '#7fb8e0'); R(6, 8, 26, 3, '#a8d4f0'); R(8, 11, 22, 26, '#4a8ac0');
    var lvl = 14 + Math.floor(Math.sin(T * 1.5) * 1.5); R(8, lvl, 22, 37 - lvl + 0, '#2a62c4'); R(8, lvl, 22, 1, '#8fd0ff');
    R(10, 11, 2, 25, 'rgba(255,255,255,0.3)');
    R(6, 5, 26, 3, '#a8d4f0'); R(10, 2, 18, 3, '#7fb8e0'); R(6, 38, 3, 2, '#556a80'); R(29, 38, 3, 2, '#556a80');
    art.text(c, 'H2O', ox + 13, oy + 24, '#ffffff', '#14349a');
    for (var i = 0; i < 3; i++) { var by = 36 - ((T * 8 + i * 9) % 20); R(14 + i * 6, by, 1, 1, '#d8f0ff'); }
    R(34, 28, 2, 12, '#9aa3b8'); R(34, 28, 14, 2, '#9aa3b8'); R(46, 28, 2, 6, '#9aa3b8');
    R(40, 22, 7, 5, '#d33'); R(42, 20, 3, 2, '#d33'); R(43, 16, 1, 4, '#888');
    if (fl(3, 0)) P(47, 35, '#7fd0ff'); else P(47, 36, '#7fd0ff');
    R(4, 4, 3, 3, '#7fd0ff'); P(5, 5, '#fff');
  };
  rm.waterplant = function (lv) {
    base('#30607e', '#386b8a', '#244458', '#376682', 'rgba(0,0,0,0.3)');
    for (var i = 0; i < 3; i++) {
      var x = 4 + i * 17;
      R(x, 12, 13, 27, '#8aa4bc'); R(x, 12, 13, 3, '#b8cfe2'); R(x + 1, 18, 11, 18, '#2a62c4'); R(x + 1, 18 + (Math.floor(T * 2 + i) % 3), 11, 1, '#8fd0ff');
      R(x + 4, 7, 5, 5, '#6a7f95'); R(x + 5, 3, 3, 4, '#6a7f95'); R(x + 3, 36, 7, 4, '#556a80');
      R(x + 10, 20, 1, 10, 'rgba(255,255,255,0.3)');
    }
    R(0, 24, 56, 2, '#9aa3b8');
    stars(lv);
  };
  rm.empty = function (lv, opt) {
    R(0, 0, 56, 44, '#1d2040'); R(0, 0, 56, 3, '#14172e'); R(0, 40, 56, 4, '#2a2e52');
    for (var y = 6; y < 40; y += 6) for (var x = (y / 6 % 2) * 6; x < 56; x += 12) R(x, y, 11, 5, '#232749');
    R(0, 0, 1, 44, '#1b1e36'); R(55, 0, 1, 44, '#1b1e36');
    // dashed frame
    for (var d = 4; d < 52; d += 4) { R(d, 6, 2, 1, '#3c4380'); R(d, 38, 2, 1, '#3c4380'); }
    for (var e = 8; e < 38; e += 4) { R(4, e, 1, 2, '#3c4380'); R(51, e, 1, 2, '#3c4380'); }
    R(22, 17, 12, 4, '#3c4380'); R(26, 13, 4, 12, '#3c4380');
  };
  art.rooms = rm; art.fronts = fr;

  // people spots per room type: {x, pose, dir}  (local x in room)
  art.spots = {
    apartment: [{ x: 18, pose: 'stand', dir: 1 }, { x: 42, pose: 'stand', dir: -1 }, { x: 48, pose: 'stand', dir: -1 }],
    family: [{ x: 16, pose: 'sit', dir: 1, dy: -3 }, { x: 22, pose: 'sit', dir: 1, dy: -3 }, { x: 42, pose: 'stand', dir: -1 }, { x: 32, pose: 'stand', dir: 1 }],
    hotel: [{ x: 38, pose: 'stand', dir: -1 }, { x: 47, pose: 'stand', dir: -1 }, { x: 26, pose: 'stand', dir: 1 }],
    office: [{ x: 16, pose: 'type', dir: -1, dy: -4 }, { x: 41, pose: 'type', dir: 1, dy: -4 }, { x: 30, pose: 'stand', dir: 1 }, { x: 52, pose: 'stand', dir: -1 }],
    cafe: [{ x: 33, pose: 'sit', dir: 1, dy: -1 }, { x: 45, pose: 'sit', dir: 1, dy: -1 }, { x: 10, pose: 'stand', dir: 1, kind: 'chef', dy: -3, stay: 1 }, { x: 29, pose: 'stand', dir: -1 }],
    fastfood: [{ x: 34, pose: 'sit', dir: -1, dy: -4 }, { x: 45, pose: 'sit', dir: -1, dy: -4 }, { x: 14, pose: 'stand', dir: 1, kind: 'chef', dy: -3, stay: 1 }, { x: 31, pose: 'stand', dir: -1 }],
    restaurant: [{ x: 21, pose: 'sit', dir: 1, dy: -1 }, { x: 36, pose: 'sit', dir: -1, dy: -1 }, { x: 38, pose: 'sit', dir: 1, dy: -1 }, { x: 8, pose: 'stand', dir: 1, kind: 'chef' }],
    gym: [{ x: 11, pose: 'run', dir: 1, dy: -3, stay: 1 }, { x: 33, pose: 'lift', dir: 1 }, { x: 24, pose: 'stand', dir: -1 }, { x: 46, pose: 'stand', dir: -1 }],
    arcade: [{ x: 8, pose: 'play', dir: 1 }, { x: 20, pose: 'play', dir: 1 }, { x: 32, pose: 'play', dir: 1 }, { x: 47, pose: 'stand', dir: 1 }],
    generator: [{ x: 38, pose: 'stand', dir: -1, kind: 'worker' }, { x: 20, pose: 'stand', dir: 1, kind: 'worker' }],
    solar: [{ x: 44, pose: 'stand', dir: -1, kind: 'worker' }],
    watertank: [{ x: 40, pose: 'stand', dir: 1, kind: 'worker' }],
    waterplant: [{ x: 50, pose: 'stand', dir: -1, kind: 'worker' }]
  };
  art.peopleCount = function (t, lv) {
    var n = { apartment: 1, family: 2, hotel: 1, office: 3, cafe: 3, fastfood: 3, restaurant: 4, gym: 3, arcade: 3, generator: 1, solar: 1, watertank: 1, waterplant: 1 }[t] || 1;
    return Math.min(art.spots[t].length, n + (lv >= 4 ? 1 : 0));
  };
  art.kindFor = function (t) { return t === 'office' ? 'suit' : (t === 'gym' ? 'sport' : null); };

  // draw a room (back layer). opt.front draws the front layer
  art.roomBack = function (ctx, type, x, y, t, lv) {
    c = ctx; ox = x; oy = y; T = t;
    (rm[type] || rm.empty)(lv || 1);
  };
  art.roomFront = function (ctx, type, x, y, t, lv) {
    if (!fr[type]) return;
    c = ctx; ox = x; oy = y; T = t; fr[type](lv || 1);
  };
  art.empty = function (ctx, x, y) { c = ctx; ox = x; oy = y; T = 0; rm.empty(1); };

  // under-construction room
  art.building = function (ctx, x, y, t, frac, secs) {
    c = ctx; ox = x; oy = y; T = t;
    R(0, 0, 56, 44, '#262a45'); R(0, 40, 56, 4, '#3a3f66'); R(0, 0, 1, 44, '#1b1e36'); R(55, 0, 1, 44, '#1b1e36');
    // steel beams
    R(2, 3, 52, 3, '#7a8090'); R(2, 3, 52, 1, '#a0a8b8');
    // scaffolding
    var sy = 8;
    R(4, sy, 2, 32, '#e0a020'); R(50, sy, 2, 32, '#e0a020');
    for (var k = 0; k < 4; k++) { R(4, sy + 4 + k * 8, 48, 1, '#e0a020'); }
    for (var q = 0; q < 3; q++) { for (var w = 0; w < 7; w++) { R(6 + w * 7, 12 + q * 8, 1, 1, '#c98a14'); } }
    R(4, 38, 48, 2, '#8a6a3a');
    // rising wall according to progress
    var h = Math.floor(28 * frac);
    R(8, 38 - h, 40, h, '#8a5a40'); for (var yy = 38 - h; yy < 38; yy += 4) R(8, yy, 40, 1, '#6a4230');
    // sparks
    if (fl(6, 0)) { P(30 + (Math.floor(T * 7) % 7), 36 - h, '#fff6a8'); P(28 + (Math.floor(T * 5) % 9), 35 - h, '#ffb347'); }
    // progress bar
    R(8, 41, 40, 2, '#111428'); R(8, 41, Math.max(1, Math.floor(40 * frac)), 2, '#4ed48a');
    // flashing beacon + swinging crane hook with a brick bundle
    R(50, 1, 3, 2, fl(2) ? '#ff9b3d' : '#7a3b00'); if (fl(2)) glow(46, 0, 11, 6, '#ff9b3d', 0.25);
    var hx = 14 + Math.round(Math.sin(T * 1.2) * 4); R(hx + 8, 6, 1, 8 + Math.round((Math.sin(T * 0.9) + 1) * 3), '#222'); R(hx + 6, 14 + Math.round((Math.sin(T * 0.9) + 1) * 3), 5, 3, '#a8553a');
    // window openings appear as the wall goes up
    for (var wq = 0; wq < 3; wq++) if (h > 12 + wq * 6) R(14 + wq * 12, 38 - h + 5, 6, 5, '#14183a');
    // hazard sign
    R(22, 14, 12, 7, '#ffd23f'); R(22, 14, 12, 1, '#222'); R(22, 20, 12, 1, '#222'); for (var z = 0; z < 6; z++) R(23 + z * 2, 15, 1, 5, '#222');
  };

  /* ---------------- icons (DOM) ---------------- */
  var PAL = {
    k: '#14183a', y: '#ffd23f', Y: '#e0902b', w: '#ffffff', g: '#3ddc84', G: '#1f9a54', b: '#4aa8ff', B: '#2a62c4',
    r: '#ff5a5a', R: '#b32a3a', p: '#9b6bff', P: '#6a3eb5', o: '#ff9b3d', n: '#8a5a34', s: '#cfd6e6', S: '#7c86a0',
    c: '#7fe8ff', m: '#c28a5a', d: '#2a2e52'
  };
  var ICONS = {
    house: ['....kk....', '...kRRk...', '..kRRRRk..', '.kRRRRRRk.', 'kRRRRRRRRk', '.kwwwwwwk.', '.kwwkkwwk.', '.kwwkkwwk.', '.kkkkkkkk.'],
    burger: ['...kkkkk...', '..koooYook.', '.kooYooooYk', 'kkkkkkkkkkk', 'kgGgGgGgGgk', 'kkkkkkkkkkk', 'knnnnnnnnnk', 'kkkkkkkkkkk', '.kooooooook', '..kkkkkkk..'],
    plant: ['..kgk.kgk.', '.kgGgkgGgk', '.kgGgggGgk', '..kgGgGgk.', '...kgGgk..', '...kkmkk..', '..kmmmmmk.', '..kmnnnmk.', '...kmmmk..', '....kkk...'],
    grid: ['kkkk.kkkk', 'kbbk.kggk', 'kbbk.kggk', 'kkkk.kkkk', '.........', 'kkkk.kkkk', 'kook.kppk', 'kook.kppk', 'kkkk.kkkk'],
    star: ['....kk....', '...kyyk...', '...kyYk...', 'kkkkyYkkkk', 'kyyyyyYYYk', '.kyyyyYYk.', '..kyyYYk..', '..kyYkYYk.', '.kyYk..kYk', '.kkk....kk'],
    people: ['..kkk..kkk.', '.kbbbk.kppk', '.kbbbk.kppk', '..kkk..kkk.', '.kBBBkkkPPk', 'kBBBBBkPPPk', 'kBBBBBkPPPk', 'kkkkkkkkkkk'],
    coin: ['..kkkkk..', '.kyyyyyk.', 'kywyyyyYk', 'kyyyYYyYk', 'kyyyYyyYk', 'kyyyYYyYk', 'kyyyyyyYk', '.kyYYYYk.', '..kkkkk..'],
    gem: ['..kkkkkk..', '.kwgggggGk', 'kgwggggGGk', 'kggggggGGk', '.kggggGGk.', '..kggGGk..', '...kGGk...', '....kk....'],
    hat: ['...kkkk...', '..koooook.', '.koowooook', 'kooooooook', 'kYYYYYYYYk', 'kkkkkkkkkk'],
    bolt: ['....kkk', '...kyyk', '..kyyk.', '.kyyyyk', '..kyyyk', '...kyk.', '..kyk..', '..kk...'],
    drop: ['...kk...', '...kbk..', '..kbbk..', '.kbwbbk.', '.kbwbbk.', 'kbbbbBBk', 'kbbbBBBk', '.kbBBBk.', '..kkkk..'],
    plus: ['..kkk..', '..kwk..', 'kkkwkkk', 'kwwwwwk', 'kkkwkkk', '..kwk..', '..kkk..'],
    menu: ['kkkkkkkk', 'kwwwwwwk', 'kkkkkkkk', '........', 'kkkkkkkk', 'kwwwwwwk', 'kkkkkkkk', '........', 'kkkkkkkk', 'kwwwwwwk', 'kkkkkkkk'],
    hammer: ['..kkkkk...', '.ksssssk..', '.kSSSSSk..', '..kkkkSk..', '.....kmk..', '.....kmk..', '.....kmk..', '.....kmk..', '.....kmk..', '.....kkk..'],
    door: ['.kkkkkkk.', 'ksssssssk', 'ksSSSSSsk', 'ksSsssSsk', 'ksSsssSsk', 'ksSsssSsk', 'ksSsswSsk', 'ksSsssSsk', 'ksSsssSsk', 'kkkkkkkkk'],
    fwd: ['kk.kk...', 'kwkkwk..', '.kwkkwk.', '..kwkkwk', '..kwkkwk', '.kwkkwk.', 'kwkkwk..', 'kk.kk...'],
    case: ['..kkkk..', '..k..k..', 'kkkkkkkk', 'ksssssSk', 'ksssssSk', 'kkkYYkkk', 'ksssssSk', 'kkkkkkkk'],
    chart: ['.......kk', '.......ks', '...kk..ks', '...ks..ks', '.kkks..ks', '.kss...ks', '.kss.kkks', 'kkkkkkkkk'],
    lock: ['..kkkk..', '.ks..sk.', '.ks..sk.', 'kkkkkkkk', 'kyyyyyYk', 'kyyk.yYk', 'kyyyyyYk', 'kkkkkkkk'],
    clock: ['..kkkk..', '.kwwwwk.', 'kwwwkwwk', 'kwwwkwwk', 'kwwkkwwk', 'kwwwwwwk', '.kwwwwk.', '..kkkk..'],
    check: ['.......kk', '......kgk', '.....kgk.', 'kk..kgk..', 'kgkkgk...', '.kggk....', '..kk.....'],
    x: ['kk....kk', 'kwk..kwk', '.kwkkwk.', '..kwwk..', '..kwwk..', '.kwkkwk.', 'kwk..kwk', 'kk....kk'],
    moon: ['..kkkk..', '.kyyyk..', 'kyyyk...', 'kyyyk...', 'kyyyk...', 'kyyyyk.k', '.kyyyyyk', '..kkkkk.'],
    warn: ['....kk....', '...kyyk...', '..kykkyk..', '..kykkyk..', '.kyykkyyk.', '.kyyyyyyk.', 'kyyykkyyyk', 'kkkkkkkkkk'],
    car: ['..kkkkk...', '.kbbwwbk..', 'kbbbbbbbbk', 'kbbbbbbbbk', 'kkddkkddkk', '..kk..kk..'],
    box: ['kkkkkkkkkk', 'kooooYoook', 'kooooYoook', 'kkkkkkkkkk', 'kmmmmYmmmk', 'kmmmmYmmmk', 'kkkkkkkkkk'],
    cart: ['k.........', 'kk........', '.kkkkkkkk.', '.kyyyyyyYk', '.kyyyyyyYk', '..kYYYYYk.', '...ss.ss..', '...ss.ss..'],
    train: ['.kkkkkkkk.', 'ksssssssSk', 'kbbsbbsbbk', 'kbbsbbsbbk', 'ksssssssSk', 'kyysssssyk', '.kkkkkkkk.', '.kk....kk.'],
    elev: ['.kkkkkkk.', 'ksyyyyysk', 'kswwkwwsk', 'kswwkwwsk', 'kswwkwwsk', 'ksbbkbbsk', 'kkkkkkkkk'],
    gift: ['.kk..kk.', 'kryrkyrk', '.kkyykk.', 'kkkkyykk', 'krrryrrk', 'krrryrrk', 'krrryrrk', 'kkkkkkkk']
  };
  var iconCache = {};
  art.icon = function (name, scale) {
    scale = scale || 3;
    var key = name + scale;
    if (iconCache[key]) return iconCache[key];
    var m = ICONS[name]; if (!m) return '';
    var w = 0; m.forEach(function (r) { w = Math.max(w, r.length); });
    var cv = document.createElement('canvas'); cv.width = w * scale; cv.height = m.length * scale;
    var x = cv.getContext('2d');
    for (var j = 0; j < m.length; j++) for (var i = 0; i < m[j].length; i++) {
      var ch = m[j][i]; if (ch === '.' || !PAL[ch]) continue;
      x.fillStyle = PAL[ch]; x.fillRect(i * scale, j * scale, scale, scale);
    }
    return (iconCache[key] = cv.toDataURL());
  };
  art.iconImg = function (name, scale, cls) { return '<img class="ic ' + (cls || '') + '" src="' + art.icon(name, scale) + '" alt="">'; };

  // room thumbnail for cards
  var thumbs = {};
  art.thumb = function (type) {
    if (thumbs[type]) return thumbs[type];
    var cv = document.createElement('canvas'); cv.width = 56; cv.height = 44;
    var x = cv.getContext('2d');
    art.roomBack(x, type, 0, 0, 0.3, 1); art.roomFront(x, type, 0, 0, 0.3, 1);
    var sp = art.spots[type];
    if (sp && sp[0] && type !== 'generator') art.person(x, sp[0].x, 40, art.newLook(sp[0].kind || art.kindFor(type)), 0, sp[0].dir, sp[0].pose === 'run' ? 'stand' : sp[0].pose);
    return (thumbs[type] = cv.toDataURL());
  };
})(window.SE);
