'use strict';
/* Skyline Empire - Phase 3 interior decoration layer.
   Adds category-specific furniture, props, pets, extra staff and small animations on top of the base room
   art in art.js (same pixel-rect style, no images, no per-frame allocation: staff "looks" are created once).
   art.roomDeco(ctx, type, x, y, t, lv, layer)  layer: 'back' (before people) or 'front' (after people). */
(function (SE) {
  var art = SE.art, c, ox, oy, T = 0;
  function R(x, y, w, h, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, w, h); }
  function P(x, y, col) { c.fillStyle = col; c.fillRect(ox + x, oy + y, 1, 1); }
  function A(a) { c.globalAlpha = a; }
  function fl(per, ph) { return Math.floor(T * per + (ph || 0)) % 2 === 0; }
  function sh(x, y, w) { A(0.3); R(x, y, w, 1, '#05060f'); A(0.15); R(x + 1, y + 1, w - 2, 1, '#05060f'); A(1); }   // floor contact shadow
  function glow(x, y, w, h, col, a) { A(a); R(x, y, w, h, col); A(1); }
  function person(x, fy, look, dir, pose) { art.person(c, ox + x, oy + fy, look, T, dir, pose); }

  // staff / extra occupants: created once
  var L = {};
  function look(k, kind, o) { var p = art.newLook(kind); for (var q in o) p[q] = o[q]; L[k] = p; }
  look('chef', null, { hat: '#fafafa', shirt: '#f4f4f8', skin: '#f2b184', hair: '#2b1d14' });
  look('barista', null, { shirt: '#2f9e66', skin: '#d99467', hair: '#5a3920' });
  look('clerk', 'suit', { shirt: '#c9a23c', skin: '#ffd2a8', hair: '#2b1d14', hat: '#8a2f42' });
  look('cook', null, { hat: '#d93a3a', shirt: '#f4f4f8', skin: '#a96a45', hair: '#1b1b2e' });
  look('office', 'suit', { skin: '#f2b184', hair: '#a86a2d' });
  look('kid', null, { shirt: '#ffcd3c', skin: '#ffd2a8', hair: '#d24a4a' });
  look('coach', 'sport', { shirt: '#e8505b', skin: '#7a4a2e', hair: '#1b1b2e' });
  look('staff', null, { hat: '#ffd23f', shirt: '#ff8a3d', skin: '#d99467', hair: '#2b1d14' });
  look('guard', null, { shirt: '#6a3eb5', skin: '#ffd2a8', hair: '#5a3920' });

  function curtains(x, y, w, h, col, col2) { R(x, y, 3, h, col); R(x + 1, y, 1, h, col2); R(x + w - 3, y, 3, h, col); R(x + w - 2, y, 1, h, col2); R(x - 1, y - 1, w + 2, 1, '#e8c25a'); }
  function books(x, y) { var cs = ['#e8505b', '#4aa8ff', '#ffd23f', '#4ed48a', '#b07bff']; for (var i = 0; i < 5; i++) R(x + i * 2, y - 3 - (i % 2), 2, 3 + (i % 2), cs[i]); }

  var deco = { back: {}, front: {} };
  var B = deco.back, F = deco.front;

  /* ---------- apartment: shelf, clock, curtains, kitchenette with steaming pot, sleeping cat ---------- */
  B.apartment = function (lv) {
    R(17, 14, 11, 1, '#5c3720'); books(18, 14); R(26, 11, 2, 3, '#fff'); R(26, 12, 2, 1, '#8b5a34');          // shelf + books + mug
    R(21, 18, 5, 5, '#e9eef8'); R(22, 19, 3, 3, '#fff'); P(23, 20, '#222'); P(23 + (Math.floor(T) % 2), 21, '#e8505b');           // wall clock
    curtains(34, 8, 15, 14, '#c0405a', '#e0607a');
    // kitchenette
    sh(40, 40, 14);
    R(41, 31, 13, 9, '#d8dce8'); R(41, 31, 13, 2, '#8a96b4'); R(41, 37, 13, 1, '#aab2c6'); R(47, 33, 1, 4, '#aab2c6');   // counter + doors
    R(42, 29, 5, 2, '#444'); R(43, 28, 3, 1, '#888');                                                                     // stove
    R(48, 29, 4, 2, '#bfe8ff'); R(49, 28, 2, 1, '#bfe8ff');                                                               // sink
    var s = (T * 0.8) % 1; A(0.6 * (1 - s)); R(44, 26 - Math.floor(s * 6), 1, 2, '#fff'); A(1);                          // pot steam
    R(51, 25, 3, 6, '#ffd966'); P(52, 25, '#fff6c8');                                                                   // hanging lamp / light fixture
    // ginger cat curled up on the bed (bright on the blue blanket; tail twitches)
    var tw = Math.floor(T * 1.5) % 2, br = Math.floor(T * 0.9) % 2;
    R(19, 29 - br, 9, 3 + br, '#ff9a3c'); R(18, 30, 2, 2, '#ff9a3c'); R(19, 27, 4, 3, '#ff9a3c');                       // body, haunch, head
    P(19, 26, '#ff9a3c'); P(22, 26, '#ff9a3c'); P(19, 27, '#ffc58a'); P(22, 27, '#ffc58a');                              // ears
    P(20, 28, '#222'); P(22, 28, '#222'); P(21, 29, '#ff6a8a');                                                           // eyes + nose
    R(21, 30, 4, 2, '#fff2e0'); R(23, 28 - br, 1, 1, '#c8641e'); R(25, 28 - br, 1, 1, '#c8641e'); R(27, 29, 2, 1, '#c8641e');   // chest + stripes
    R(28, 31 - tw, 2, 1, '#c8641e'); P(30, 30 - tw, '#c8641e');                                                           // tail
    if (lv >= 2 && fl(0.5, 0)) { A(0.8); P(23, 24 - (Math.floor(T * 2) % 2), '#fff'); P(24, 22 - (Math.floor(T * 2) % 2), '#fff'); A(1); }   // z z z
  };
  /* ---------- family flat: string lights, bookshelf, toys, dog, bouncing ball ---------- */
  B.family = function (lv) {
    var cs = ['#ff6a6a', '#ffd23f', '#4ed48a', '#4aa8ff'];
    R(4, 5, 28, 1, '#3a2a1a'); for (var i = 0; i < 9; i++) { P(5 + i * 3, 6, cs[(i + Math.floor(T * 2)) % 4]); }
    R(20, 9, 9, 1, '#6a4426'); books(21, 9); R(27, 6, 2, 3, '#4ed48a'); P(27, 5, '#4ed48a');
    sh(18, 40, 14);
    var by = Math.abs(Math.sin(T * 3)) * 6; R(32, 36 - Math.floor(by), 2, 2, '#ff6a6a');                                    // ball
    R(34, 38, 3, 2, '#4aa8ff'); R(35, 37, 1, 1, '#ffd23f'); R(37, 38, 2, 2, '#e8505b');                                     // blocks
    if (lv >= 3) { R(31, 15, 3, 8, '#e8c25a'); R(30, 14, 5, 2, '#ff6a6a'); glow(26, 16, 12, 18, '#ffe9a8', 0.08); }        // floor lamp
  };
  /* ---------- hotel: curtains, concierge desk + bell, key rack, flowers, receptionist, carpet runner ---------- */
  B.hotel = function (lv) {
    curtains(36, 8, 15, 15, '#e8c25a', '#fff0a8');
    R(30, 39, 15, 1, '#c9a23c'); R(31, 38, 13, 1, '#e8c25a');                                                               // carpet runner
    if (lv >= 3) {                                                                                                          // concierge desk replaces the night stand
      R(42, 24, 11, 6, '#3a1620'); for (var k = 0; k < 5; k++) { R(43 + k * 2, 25, 1, 2, '#ffd23f'); R(43 + k * 2, 28, 1, 1, '#c9a23c'); }   // key rack
      sh(41, 40, 14); R(41, 32, 13, 8, '#5a3a1a'); R(41, 32, 13, 2, '#a8733f'); R(41, 36, 13, 1, '#3a2410'); R(46, 29, 3, 3, '#ffd23f'); P(47, 28, '#fff6a8');
      R(51, 29, 2, 3, '#e8505b'); R(51, 28, 2, 1, '#4ed48a');
      if (lv >= 4) person(46, 38, L.clerk, -1, fl(0.5, 0) ? 'stand' : 'stand');
    }
    R(33, 28, 2, 4, '#fff'); R(32 + (Math.floor(T) % 2), 26, 3, 3, '#ff6fb1'); P(33, 27, '#ffd23f');                          // flower vase
    if (lv >= 6) for (var q = 0; q < 3; q++) if (fl(2, q)) P(7 + q * 9, 7 + (q % 2) * 2, '#fff6b0');
  };
  F.hotel = function (lv) { if (lv >= 3) { R(42, 34, 12, 1, '#c9a23c'); P(52, 33, '#fff6b0'); } };
  /* ---------- office: meeting table, water cooler, printer, ticker, extra worker ---------- */
  B.office = function (lv) {
    sh(26, 40, 11); R(26, 36, 10, 2, '#c8a46a'); R(27, 38, 1, 2, '#8a6a3a'); R(34, 38, 1, 2, '#8a6a3a');
    R(28, 34, 4, 2, '#222'); R(29, 34, 2, 1, '#5fd0ff'); R(33, 35, 2, 1, '#fff'); R(26, 35, 1, 1, '#ff6a6a');             // laptop + papers + mug
    R(22, 22, 3, 5, '#cfe8ff'); R(22, 22, 3, 1, '#9ccaf0'); R(22, 27, 3, 2, '#bbb'); R(22, 29, 3, 6, '#e9eef8');           // water cooler
    if (fl(1.5, 0)) P(23, 24, '#fff'); else P(23, 26, '#fff');
    if (lv >= 3) { R(4, 22, 48, 3, '#10142b'); var o = Math.floor(T * 14) % 56; for (var i = 0; i < 7; i++) { var px = (i * 9 + o) % 56; if (px < 52) R(4 + px, 23, 3, 1, i % 2 ? '#5fd0ff' : '#ffd23f'); } }   // LED ticker
    if (lv >= 5) { R(2, 26, 3, 14, '#2a2e44'); for (var j = 0; j < 4; j++) { R(2, 28 + j * 3, 3, 1, '#1a1d30'); P(3, 28 + j * 3, fl(3, j) ? '#4ed48a' : '#ff6a6a'); } }    // server rack
  };
  F.office = function (lv) { if (lv >= 2) { R(22, 38, 14, 1, 'rgba(0,0,0,0.25)'); } };
  /* ---------- cafe: pastry case, string lights, hanging plants, wall clock, barista ---------- */
  B.cafe = function (lv) {
    for (var i = 0; i < 6; i++) { P(28 + i * 4, 5 + (i % 2), fl(2, i) ? '#ffd23f' : '#fff3b0'); }
    R(29, 6, 1, 6, '#2f9e44'); R(28, 12, 3, 2, '#b5651d'); P(28, 14, '#3fc15a'); P(30, 15, '#3fc15a');                         // hanging plant
    R(27, 15, 5, 5, '#e9eef8'); R(28, 16, 3, 3, '#fff'); P(29, 17, '#222'); P(29 + (Math.floor(T) % 2), 18, '#e8505b');
    R(30, 22, 1, 1, '#fff');
    person(14, 30, L.barista, 1, 'stand');                                                                                      // barista behind the counter
    if (lv >= 3) { R(36, 25, 6, 3, '#4a2d1c'); R(37, 26, 4, 1, '#ffd23f'); }                                                    // price plaque
  };
  F.cafe = function (lv) {
    R(13, 27, 9, 3, 'rgba(190,230,255,0.45)'); R(13, 27, 9, 1, '#fff'); R(14, 28, 3, 2, '#d99a3c'); R(18, 28, 3, 2, '#e8505b'); P(15, 27, '#f4d08a');   // glass pastry case
    R(23, 28, 2, 2, '#fff'); P(24, 27, '#ffd23f');                                                                          // tip jar
    if (lv >= 2) { R(26, 28, 4, 2, '#e9eef8'); P(27, 27, '#fff'); if (fl(1, 0)) { A(0.5); P(27, 25, '#fff'); A(1); } }       // second coffee cup
  };
  /* ---------- fast food: fryer, drink machine, mascot standee, floor tiles, trash bin ---------- */
  B.fastfood = function (lv) {
    for (var i = 0; i < 14; i++) { R(i * 4, 41, 2, 1, 'rgba(255,255,255,0.18)'); R(i * 4 + 2, 42, 2, 1, 'rgba(255,255,255,0.18)'); }
    R(38, 31, 4, 9, '#d93a3a'); R(37, 30, 6, 2, '#a82828'); R(39, 33, 2, 1, '#fff');                                           // bin
    // mascot standee "Bunny Bun": larger burger character, waves its arm
    sh(46, 40, 10);
    var wv = Math.floor(T * 3) % 2;
    R(49, 20, 4, 1, '#f4b84a'); R(48, 21, 6, 1, '#f4b84a'); R(47, 22, 8, 3, '#f4b84a'); R(47, 22, 8, 1, '#ffd27a');            // top bun dome
    P(49, 22, '#fff2c0'); P(52, 23, '#fff2c0'); P(50, 21, '#fff2c0');                                                           // sesame
    R(47, 25, 8, 4, '#f6d070'); P(49, 26, '#222'); P(52, 26, '#222'); P(49, 25, '#fff'); P(52, 25, '#fff');                      // face + eyes
    R(50, 28, 2, 1, '#a8481e'); P(49, 27, '#ff8a8a'); P(53, 27, '#ff8a8a');                                                      // smile + cheeks
    R(46, 29, 10, 1, '#4ed48a'); R(47, 30, 1, 1, '#4ed48a'); R(50, 30, 2, 1, '#4ed48a'); R(53, 30, 1, 1, '#4ed48a');            // lettuce frill
    R(47, 31, 8, 3, '#8a3a1a'); R(47, 31, 8, 1, '#a8481e'); R(47, 34, 8, 1, '#ffd23f'); P(48, 35, '#ffd23f'); P(53, 35, '#ffd23f');   // patty + cheese
    R(47, 35, 8, 3, '#f4b84a'); R(47, 37, 8, 1, '#c98a2a');                                                                     // bottom bun
    R(48, 38, 2, 2, '#444'); R(52, 38, 2, 2, '#444'); R(47, 39, 3, 1, '#d93a3a'); R(52, 39, 3, 1, '#d93a3a');                    // legs + shoes
    R(45, 30 + wv * -2, 2, 4, '#f4b84a'); R(44, 29 + wv * -2, 2, 2, '#fff');                                                    // waving arm + glove
    R(55, 31, 1, 4, '#f4b84a');
    person(24, 36, L.cook, 1, 'stand');                                                                                           // cook behind the counter
  };
  F.fastfood = function (lv) {
    R(22, 30, 5, 1, '#e8505b'); R(23, 28, 3, 2, '#fff'); R(24, 27, 1, 1, '#d93a3a');                                              // soda cups
    R(5, 29, 5, 2, '#ffd23f'); R(6, 28, 3, 1, '#ffe27a'); R(12, 29, 3, 2, '#fff');                                                // fries tray + napkins
    if (lv >= 3) { var f = (T * 1.2) % 1; A(0.5 * (1 - f)); R(8, 26 - Math.floor(f * 4), 1, 2, '#fff'); A(1); }
  };
  /* ---------- restaurant: open kitchen with chef + steam, ticket rail, candles, curtains ---------- */
  B.restaurant = function (lv) {
    curtains(37, 9, 14, 12, '#8a1f3a', '#b02a4a');
    R(21, 9, 16, 14, '#1a0c14'); R(22, 10, 14, 12, '#ff9a4a'); glow(22, 10, 14, 12, '#fff3b0', 0.18);               // kitchen pass window
    R(22, 18, 14, 4, '#7a7f90'); R(22, 18, 14, 1, '#cfd6e6'); R(24, 15, 4, 3, '#444'); R(25, 14, 2, 1, '#888');           // stove + pot
    var s = (T * 0.9) % 1; A(0.6 * (1 - s)); R(25 + Math.floor(Math.sin(T * 3) * 1), 12 - Math.floor(s * 3), 2, 2, '#fff'); A(1);
    R(21, 8, 16, 1, '#e8c25a'); R(21, 23, 16, 1, '#e8c25a'); R(21, 8, 1, 16, '#e8c25a'); R(36, 8, 1, 16, '#e8c25a');
    person(31, 20, L.chef, -1, 'hammer');
    R(32, 11, 4, 5, '#fff6c8'); R(33, 12, 2, 1, '#999'); R(33, 14, 2, 1, '#999');                                          // order tickets on rail
    P(30, 29, fl(3, 0) ? '#ffd23f' : '#ff9a3c'); P(48, 28, fl(3, 1) ? '#ffd23f' : '#ff9a3c');                              // candle flames
    if (lv >= 4) { R(2, 27, 2, 13, '#2f9e44'); R(1, 25, 4, 3, '#3fc15a'); R(0, 28, 2, 3, '#52d870'); }
  };
  /* ---------- gym: punching bag, yoga ball, kettlebells, water cooler, coach ---------- */
  B.gym = function (lv) {
    var sw = Math.round(Math.sin(T * 2.2) * 1.2); R(22, 3, 1, 8, '#555'); R(20 + sw, 11, 5, 11, '#c0392b'); R(20 + sw, 11, 5, 2, '#e8505b'); R(21 + sw, 14, 1, 7, '#e0594a'); R(22 + sw, 21, 3, 1, '#7a1f16');
    sh(21, 40, 9); R(21, 34, 6, 6, '#3fa7ff'); R(22, 33, 4, 1, '#3fa7ff'); R(22, 35, 2, 2, '#9fd4ff');                          // yoga ball
    R(41, 40, 0, 0, '#000');
    if (lv >= 2) { for (var i = 0; i < 3; i++) { R(30 + i * 4, 38, 3, 2, '#2a2a3a'); R(31 + i * 4, 37, 1, 1, '#2a2a3a'); } }   // kettlebells
    if (lv >= 4) { R(2, 34, 3, 6, '#cfe8ff'); R(2, 33, 3, 1, '#9ccaf0'); if (fl(2, 0)) P(3, 36, '#fff'); }                       // water dispenser
    if (lv >= 5) person(29, 37, L.coach, -1, 'stand');
  };
  /* ---------- arcade: neon sign, disco ball, floor lights, bean bags, attendant ---------- */
  B.arcade = function (lv) {
    var on = fl(2.5, 0), col = on ? '#ff3fa4' : '#ff7ac8';
    art.text(c, 'PLAY', ox + 22, oy + 10, col, '#3a0a2a'); R(20, 9, 1, 7, '#3fe8ff'); R(38, 9, 1, 7, '#3fe8ff');
    // disco ball
    R(42, 3, 1, 3, '#aaa'); R(40, 6, 5, 4, '#cfd8ee'); for (var i = 0; i < 4; i++) { P(40 + ((i * 2 + Math.floor(T * 6)) % 5), 6 + (i % 4), '#fff'); }
    glow(30, 20, 26, 14, '#3fe8ff', 0.04 + 0.04 * (Math.floor(T * 3) % 2));
    for (var j = 0; j < 14; j++) R(j * 4, 41, 3, 2, (j + Math.floor(T * 3)) % 3 === 0 ? '#ff3fa4' : ((j + Math.floor(T * 3)) % 3 === 1 ? '#3fe8ff' : '#7a3fd6'));   // floor lights
    if (lv >= 3) { sh(37, 40, 4); R(36, 36, 5, 4, '#e8505b'); R(36, 35, 5, 1, '#ff7a85'); }                                    // bean bag
    if (lv >= 5) person(52, 38, L.guard, -1, 'stand');
  };
  F.arcade = function (lv) { if (lv >= 2) { R(3, 38, 2, 2, fl(2, 0) ? '#ffd23f' : '#fff3b0'); R(7, 38, 2, 2, '#ff6fb1'); } };
  /* ---------- utilities: gauges, status lamps, pipes with flowing drops, extinguisher ---------- */
  B.generator = function (lv) {
    R(42, 9, 10, 8, '#2a2e3c'); R(43, 10, 8, 6, '#111'); R(44, 11, 3, 3, '#e9eef8'); P(45 + (Math.floor(T * 3) % 2), 12, '#e8505b'); R(48, 11, 2, 4, '#3a3f56'); R(48, 14 - Math.floor((Math.sin(T * 2) + 1) * 1.5), 2, 1, '#4ed48a');
    R(10, 6, 20, 2, '#7a8090'); for (var i = 0; i < 4; i++) { if (fl(3, i)) P(12 + ((i * 5 + Math.floor(T * 8)) % 17), 7, '#ffd23f'); }
    R(35, 8, 4, 4, fl(2, 0) ? '#ff5d5d' : '#7a1f1f'); glow(32, 6, 10, 10, '#ff5d5d', fl(2, 0) ? 0.14 : 0);                      // rotating beacon
  };
  B.solar = function (lv) {
    R(44, 24, 9, 12, '#2a2e44'); R(45, 25, 7, 4, '#0c0f1e'); var w = 2 + Math.floor((Math.sin(T) + 1) * 2); R(46, 26, w, 2, '#4ed48a'); R(45, 31, 7, 1, '#4aa8ff'); P(46, 33, fl(2, 0) ? '#4ed48a' : '#1d7a40'); P(48, 33, '#ffd23f'); P(50, 33, '#ff6a6a');
    R(6, 30, 8, 5, '#3a3f56'); R(7, 31, 6, 3, '#1e2236'); for (var k = 0; k < 4; k++) R(7 + k + k, 32, 1, 1, '#4ed48a');
  };
  B.watertank = function (lv) {
    R(46, 14, 6, 6, '#e9eef8'); R(47, 15, 4, 4, '#111'); var a = T * 1.3; P(49 + Math.round(Math.cos(a) * 1), 17 + Math.round(Math.sin(a) * 1), '#e8505b');   // gauge
    R(4, 10, 4, 24, '#8a96b4'); for (var i = 0; i < 3; i++) { var f = ((T * 0.9 + i * 0.33) % 1); P(5, 12 + Math.floor(f * 20), '#7fd0ff'); }
  };
  B.waterplant = function (lv) {
    R(4, 12, 20, 3, '#6f7a96'); for (var i = 0; i < 4; i++) { var x = ((T * 10 + i * 5) % 20); P(4 + Math.floor(x), 13, '#7fd0ff'); }
    R(6, 26, 8, 6, '#3a4a6a'); R(7, 27, 6, 4, '#0c1e3a'); R(8, 28 + Math.floor((Math.sin(T * 2) + 1)), 4, 1, '#7fd0ff');
    R(40, 6, 4, 4, fl(2, 1) ? '#4ed48a' : '#1d7a40'); R(38, 28, 4, 12, '#d93a3a'); R(39, 29, 2, 2, '#fff');
  };

  art.roomDeco = function (ctx, type, x, y, t, lv, layer) {
    var f = (layer === 'front' ? F : B)[type]; if (!f) return;
    c = ctx; ox = x; oy = y; T = t; f(lv || 1); c.globalAlpha = 1;
  };
})(window.SE);
