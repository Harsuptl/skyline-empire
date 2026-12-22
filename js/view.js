'use strict';
/* Skyline Empire - canvas view: sky, city, tower cross-section, crane, people, touch scrolling */
(function (SE) {
  var V = SE.view = {};
  var G = SE.game, art = SE.art;
  var canvas, ctx, LW = 180, LH = 360, K = 4, dpr = 1, offX = 0, offBase = 0, camX = 0, velX = 0, camXTarget = null, camTop = -400, vel = 0, hudL = 80, navL = 40;
  var tsec = 0, camTarget = null;
  var pmap = new WeakMap();
  var popups = [], bonus = null, bonusT = 40;
  var street = { cars: [], peds: [], lobby: [] };
  V.highlightEmpty = false;
  V.selected = null;

  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function R(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  var NT = rgb('#0a0f30'), NB = rgb('#27408a'), DT = rgb('#3d98e0'), DB = rgb('#c2eaff'), UT = rgb('#4b3a86'), UB = rgb('#ff9a5c');
  var NW = rgb('#16245a'), NW2 = rgb('#2c4a9a'), DW = rgb('#6ec0f0'), DW2 = rgb('#a8dcf8');

  /* ---------- seeded city skyline ---------- */
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function makeCity(seed, minH, maxH, minW, maxW, span) {
    var r = rng(seed), b = [], x = -10;
    while (x < span) {
      var w = Math.floor(minW + r() * (maxW - minW)), h = Math.floor(minH + r() * (maxH - minH));
      b.push({ x: x, w: w, h: h, roof: r() < 0.3 ? 1 : (r() < 0.3 ? 2 : 0), seed: Math.floor(r() * 1000) });
      x += w + Math.floor(r() * 3);
    }
    return b;
  }
  var cityFar = makeCity(11, 60, 150, 14, 26, 420), cityNear = makeCity(7, 40, 110, 18, 32, 420);
  var clouds = [{ x: 20, y: 120, s: 1 }, { x: 110, y: 190, s: 0.7 }, { x: 200, y: 90, s: 1.2 }, { x: 290, y: 240, s: 0.8 }];

  /* ---------- setup ---------- */
  V.init = function (cv) {
    canvas = cv;
    window.addEventListener('resize', V.resize);
    window.addEventListener('orientationchange', function () { setTimeout(V.resize, 200); });
    bindInput();
    initStreet();
    V.resize();
    V.focusTop(true);
  };
  V.resize = function () {
    var host = canvas.parentElement;
    var cssW = host.clientWidth, cssH = host.clientHeight;
    dpr = window.devicePixelRatio || 1;
    K = Math.max(1, Math.floor(cssW * dpr / 180));
    LW = Math.floor(cssW * dpr / K); LH = Math.ceil(cssH * dpr / K);
    canvas.width = LW; canvas.height = LH;
    canvas.style.width = (LW * K / dpr) + 'px'; canvas.style.height = (LH * K / dpr) + 'px';
    canvas.style.left = ((cssW - LW * K / dpr) / 2) + 'px';
    ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    offBase = Math.floor((LW - 180) / 2); offX = offBase - Math.round(camX);
    var hud = document.getElementById('hud'), nav = document.getElementById('nav');
    hudL = Math.ceil((hud ? hud.offsetHeight : 160) * dpr / K);
    navL = Math.ceil((nav ? nav.offsetHeight : 70) * dpr / K);
    clampCam();
  };
  function nF() { return G.S().floors.length; }
  function roofY() { return -(nF() + 1) * SE.RH; }
  function minCam() { var m = roofY() - hudL - 66; return Math.min(m, maxCam()); }
  // when looking at the lots to the side, let the ground rise up the screen so the lot gets more room
  function lotFrac() { return clamp((Math.abs(camX) - 40) / 100, 0, 1); }
  function ugExtra() { return SE.UG_TOP + SE.UG_ORDER.length * SE.UG_H + 14 - 36; }   // how far the camera may dive below the street
  function maxCam() { return 36 + navL - LH + Math.round(LH * 0.16 * lotFrac()) + ugExtra(); }
  var CAMX = 186;   // how far the camera may pan left / right (world px)
  function clampCam() { camTop = clamp(camTop, minCam(), maxCam()); camX = clamp(camX, -CAMX, CAMX); }
  // pan sideways to a plot (-1 west lot, 1 east lot, 0 = the tower)
  V.panTo = function (wx) { camXTarget = clamp(wx, -CAMX, CAMX); };
  V.focusGround = function () { camTarget = 36 + navL - LH; };
  V.focusUG = function (id) {
    var i = SE.UG_ORDER.indexOf(id), cy = SE.UG_TOP + i * SE.UG_H + SE.UG_H / 2;
    camTarget = clamp(cy - (hudL + LH - navL) / 2, minCam(), maxCam()); V.panTo(0);
  };
  V.focusPlot = function (id) { camTarget = 36 + navL - LH + Math.round(LH * 0.16); V.panTo(SE.PLOTS[id].x < 0 ? -CAMX : (SE.PLOTS[id].x > 180 ? CAMX : 0)); };
  V.focusTop = function (instant) { var t = minCam(); if (instant) camTop = t; else camTarget = t; };
  V.elevCars = function () { return ecars; };
  V.focusFloor = function (fi) {
    var y = -(fi + 2) * SE.RH + SE.RH / 2;
    camTarget = clamp(y - (LH - navL - hudL) / 2 - hudL * 0.2 - 10 + (hudL - navL) / 2 * 0, minCam(), maxCam());
  };
  V.world = function () { return { camTop: camTop, LH: LH, camX: camX, LW: LW }; };

  /* ---------- input ---------- */
  function bindInput() {
    var down = null, pendingTap = null;
    canvas.addEventListener('pointerdown', function (e) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), cam: camTop, camx: camX, axis: null, moved: false, ly: e.clientY, lx: e.clientX, lt: performance.now() };
      vel = 0; velX = 0; camTarget = null; camXTarget = null;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dy = (e.clientY - down.y) * dpr / K, dx = (e.clientX - down.x) * dpr / K;
      if (!down.moved && (Math.abs(e.clientY - down.y) > 7 || Math.abs(e.clientX - down.x) > 7)) {
        down.moved = true; down.axis = Math.abs(e.clientX - down.x) > Math.abs(e.clientY - down.y) * 1.2 ? 'x' : 'y';   // lock to one direction per drag
      }
      if (down.moved) {
        var now = performance.now(), dt = (now - down.lt) / 1000;
        if (down.axis === 'y') {
          camTop = clamp(down.cam - dy, minCam(), maxCam());
          if (dt > 0.001) { vel = vel * 0.6 + (-(e.clientY - down.ly) * dpr / K / dt) * 0.4; down.ly = e.clientY; }
        } else {
          camX = clamp(down.camx - dx, -CAMX, CAMX);
          if (dt > 0.001) { velX = velX * 0.6 + (-(e.clientX - down.lx) * dpr / K / dt) * 0.4; down.lx = e.clientX; }
        }
        down.lt = now;
      }
    });
    function end(e) {
      if (!down) return;
      var d = down; down = null;
      if (!d.moved) {
        // handle the tap on the following 'click' event so a dialog opened by this tap
        // can never receive the same touch as a "ghost click" (e.g. hit Sell by accident)
        pendingTap = { x: e.clientX, y: e.clientY, t: performance.now() }; vel = 0;
        setTimeout(function () { if (pendingTap) { var p = pendingTap; pendingTap = null; tap(p.x, p.y); } }, 350);
      }
      else if (performance.now() - d.lt > 80) { vel = 0; velX = 0; }
    }
    canvas.addEventListener('click', function () {
      if (pendingTap && performance.now() - pendingTap.t < 600) { var p = pendingTap; pendingTap = null; tap(p.x, p.y); }
    });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', function () { down = null; });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) camX = clamp(camX + (e.deltaX || e.deltaY) * dpr / K * 0.5, -CAMX, CAMX); else camTop = clamp(camTop + e.deltaY * dpr / K * 0.5, minCam(), maxCam()); camTarget = null; }, { passive: false });
  }
  function tap(cx, cy) {
    var rc = canvas.getBoundingClientRect();
    var lx = (cx - rc.left) * dpr / K, ly = (cy - rc.top) * dpr / K;
    SE.emit('sfx', 'tap');
    if (bonus && Math.abs(lx - bonus.x) < 12 && Math.abs(ly - (bonus.y - camTop)) < 12) {
      var amt = Math.max(100, G.C().total * 1.2);
      G.addCoins(amt); popups.push({ x: bonus.x - offX, y: bonus.y, vy: -14, txt: '+' + SE.fmt(amt), life: 2, col: '#ffd23f', big: true });
      SE.emit('sfx', 'coin'); bonus = null; bonusT = 50 + Math.random() * 50; return;
    }
    var wx = lx - offX - SE.TX, wy = ly + camTop;
    var dn = navHit(lx, ly); if (dn) { dn(); return; }
    if (wy >= SE.UG_TOP && wy < SE.UG_TOP + SE.UG_ORDER.length * SE.UG_H && wx >= -3 && wx < SE.RW * 3 + 3) { SE.emit('tapUG', { id: SE.UG_ORDER[Math.floor((wy - SE.UG_TOP) / SE.UG_H)] }); return; }
    // edge arrows (go to the neighbouring lots) and the lots themselves
    var ar = arrowHit(lx, ly); if (ar) { V.panTo(ar); return; }
    if (wy > -62 && wy < 8) {
      var wwx = lx - offX;
      for (var pi = 0; pi < SE.PLOT_ORDER.length; pi++) {
        var pd = SE.PLOTS[SE.PLOT_ORDER[pi]];
        if (wwx >= pd.x && wwx < pd.x + pd.w) { SE.emit('tapPlot', { id: pd.id }); return; }
      }
    }
    if (SE.elev && SE.elev.cars() > 0 && wx >= -3 && wx < 10 && wy < 0 && wy > -(nF() + 1) * SE.RH) { SE.emit('tapElev'); return; }
    if (wx >= -3 && wx < SE.RW * 3 + 3) {
      if (wy >= 0) return;
      var n = Math.floor(-wy / SE.RH), fi = n - 1;
      if (fi < 0) { SE.emit('tapLobby'); return; }
      if (fi >= nF()) { SE.emit('tapRoof'); return; }
      var si = clamp(Math.floor(wx / SE.RW), 0, 2);
      SE.emit('tapRoom', { fi: fi, si: si }); return;
    }
    if (wy < roofY()) SE.emit('tapRoof');
  }

  /* ---------- people sim ---------- */
  function slotState(r) {
    var s = pmap.get(r);
    if (!s) { s = { people: [], acc: 0, tm: 1 + Math.random() * 3 }; pmap.set(r, s); }
    return s;
  }
  function pickSpot(t, p) {
    var sp = art.spots[t];
    var i = Math.floor(Math.random() * sp.length);
    p.spot = sp[i]; p.tx = sp[i].x;
  }
  function simRoom(r, dt, visible) {
    var s = slotState(r), T = r.t;
    var want = r.working ? art.peopleCount(T, r.lv) : 0;
    if (visible) {
      while (s.people.length < want) {
        var i = s.people.length, sp = art.spots[T][i % art.spots[T].length];
        s.people.push({ look: art.newLook(sp.kind || art.kindFor(T)), x: sp.x, tx: sp.x, state: 'act', timer: Math.random() * 4, spot: sp, home: sp, dir: sp.dir });
      }
      while (s.people.length > want) s.people.pop();
      for (var k = 0; k < s.people.length; k++) {
        var p = s.people[k];
        if (p.state === 'walk') {
          var dx = p.tx - p.x, step = 11 * dt;
          if (Math.abs(dx) <= step) { p.x = p.tx; p.state = 'act'; p.timer = 4 + Math.random() * 9; }
          else { p.x += Math.sign(dx) * step; p.dir = dx > 0 ? 1 : -1; }
        } else {
          p.timer -= dt;
          if (p.timer <= 0) {
            if (p.home && p.home.stay) { p.timer = 4 + Math.random() * 5; continue; }
            pickSpot(T, p); p.state = 'walk'; if (p.tx === p.x) { p.state = 'act'; p.timer = 3; }
          }
        }
      }
    }
    // coin popups
    if (r.working && r.inc > 0) {
      s.acc += r.inc / 60 * dt; s.tm -= dt;
      if (s.tm <= 0) {
        if (s.acc >= 1) {
          var x = SE.TX + r.si * SE.RW + 28, y = -(r.fi + 2) * SE.RH + 14;
          popups.push({ x: x, y: y, vy: -9, txt: '+' + SE.fmt(s.acc), life: 1.6, col: '#ffe66a' });
          s.acc = 0;
        }
        s.tm = 4 + Math.random() * 4;
      }
    }
  }

  function initStreet() {
    street.cars = [
      { x: 20, v: 16, col: '#e8505b', dir: 1 }, { x: 150, v: 11, col: '#3b82f6', dir: -1 }, { x: 90, v: 20, col: '#ffcd3c', dir: 1 },
      { x: -200, v: 14, col: '#4ed48a', dir: 1 }, { x: 330, v: 13, col: '#b07bff', dir: -1 }, { x: 440, v: 18, col: '#ff8a3d', dir: -1 },
      { x: -60, v: 9, col: '#f2c230', dir: 1, kind: 'bus' }, { x: 260, v: 8, col: '#3fb6a8', dir: -1, kind: 'bus' }
    ];
    street.peds = [];
    for (var i = 0; i < 7; i++) street.peds.push(newPed(-240 + Math.random() * 660));
    street.lobby = [];
    for (var j = 0; j < 3; j++) street.lobby.push({ look: art.newLook(j === 1 ? 'suit' : null), x: 20 + j * 50, tx: 30 + j * 40, state: 'walk', timer: 0, dir: 1 });
  }
  function newPed(x) { return { look: art.newLook(), x: x, dir: Math.random() < 0.5 ? 1 : -1, v: 7 + Math.random() * 5, door: Math.random() < 0.35, alpha: 1 }; }

  /* ---------- sky ---------- */
  function updateSky() {
    var ph = (0.72 + tsec / 360) % 1, sun = Math.sin(ph * 2 * Math.PI);
    var day = clamp(0.5 + sun * 0.95, 0, 1); day = day * day * (3 - 2 * day);
    var dusk = Math.max(0, 1 - Math.abs(day - 0.42) / 0.3) * 0.75;
    var top = mix(mix(NT, DT, day), UT, dusk), bot = mix(mix(NB, DB, day), UB, dusk);
    var w = mix(NW, DW, day), w2 = mix(NW2, DW2, day);
    SE.sky.top = top; SE.sky.bot = bot; SE.sky.win = css(w); SE.sky.win2 = css(w2); SE.sky.day = day; SE.sky.night = 1 - day; SE.sky.stars = 1 - day; SE.sky.dusk = dusk; SE.sky.ph = ph;
  }
  function drawSky() {
    var s = SE.sky, bands = 28;
    for (var i = 0; i < bands; i++) {
      var y0 = Math.floor(i * LH / bands), y1 = Math.floor((i + 1) * LH / bands);
      ctx.fillStyle = css(mix(s.top, s.bot, i / (bands - 1)));
      ctx.fillRect(0, y0, LW, y1 - y0);
    }
    // stars
    if (s.stars > 0.05) {
      var r = rng(5);
      ctx.globalAlpha = Math.min(1, s.stars);
      for (var k = 0; k < 60; k++) {
        var sx = Math.floor(r() * LW), sy = Math.floor(r() * LH * 0.8), tw = (Math.floor(tsec * 1.5 + k) % 5) === 0;
        ctx.fillStyle = tw ? '#8fa6ff' : '#fff'; ctx.fillRect(sx, sy, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    // sun and moon travel across the sky; the horizon glows orange at dawn and dusk
    var ph = s.ph || 0, hy = LH - 40 - Math.max(0, camTop * 0.0);
    if (s.dusk > 0.05) {
      for (var gb = 0; gb < 10; gb++) { ctx.globalAlpha = s.dusk * 0.30 * (1 - gb / 10); ctx.fillStyle = '#ff9a5c'; ctx.fillRect(0, -Math.round(camTop) - (gb + 1) * 9 - 30, LW, 9); }
      ctx.globalAlpha = 1;
    }
    var isDay = ph < 0.5, f = isDay ? ph / 0.5 : (ph - 0.5) / 0.5;
    var mx = Math.round(LW * (0.08 + 0.84 * f)), my = Math.round(hudL + 14 + (1 - Math.sin(f * Math.PI)) * 46 - camTop * 0.04);
    if (!isDay && s.stars > 0.15) {
      ctx.globalAlpha = Math.min(1, s.stars);
      R(mx - 5, my - 7, 11, 1, '#fff6c8'); R(mx - 7, my - 6, 15, 12, '#fff6c8'); R(mx - 5, my + 6, 11, 1, '#fff6c8');
      R(mx + 1, my - 3, 3, 3, '#e6dca4'); R(mx - 4, my + 1, 2, 2, '#e6dca4');
      ctx.globalAlpha = 0.15; R(mx - 11, my - 10, 23, 20, '#fff6c8'); ctx.globalAlpha = 1;
    } else if (isDay && s.day > 0.1) {
      var warm = s.dusk > 0.2 ? '#ffb070' : '#fff3a0';
      ctx.globalAlpha = Math.min(1, (s.day - 0.1) * 3);
      R(mx - 6, my - 7, 13, 14, warm); R(mx - 8, my - 5, 17, 10, warm); R(mx - 4, my - 3, 9, 6, s.dusk > 0.2 ? '#ffd9a8' : '#fffbd0');
      ctx.globalAlpha = 0.16; R(mx - 12, my - 11, 25, 22, warm); ctx.globalAlpha = 1;
    }
    // clouds
    var cc = mix(mix([60, 70, 130], [255, 255, 255], s.day), [255, 190, 150], s.dusk * 0.6);
    ctx.globalAlpha = 0.25 + 0.5 * s.day;
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c], cxp = ((cl.x + tsec * 2.2 * cl.s) % (LW + 60)) - 30, cyp = cl.y - camTop * 0.12;
      cyp = ((cyp % (LH + 80)) + (LH + 80)) % (LH + 80) - 40;
      var w = Math.floor(22 * cl.s);
      ctx.fillStyle = css(cc);
      ctx.fillRect(cxp, cyp + 3, w, 4); ctx.fillRect(cxp + 4, cyp, w - 9, 4); ctx.fillRect(cxp + 2, cyp + 6, w - 3, 2);
    }
    ctx.globalAlpha = 1;
  }
  function drawCity(list, f, night, day, base) {
    var g = -camTop, gs = (LH - 36);
    var by = gs + (g - gs) * f;
    if (by < -200) return;
    var dayCol = list === cityFar ? rgb('#7f9fcf') : rgb('#5f7fb0');
    var nightCol = list === cityFar ? rgb('#161c52') : rgb('#0f1440');
    var col = css(mix(nightCol, dayCol, SE.sky.day));
    var dusk = SE.sky.dusk;
    if (dusk > 0.1) col = css(mix(mix(nightCol, dayCol, SE.sky.day), [90, 60, 110], dusk * 0.4));
    var litA = Math.min(1, SE.sky.night * 1.4);
    var shift = camX * f * 0.5, SPAN = 420;
    for (var i = 0; i < list.length; i++) {
      var b = list[i], top = by - b.h;
      if (top > LH) continue;
      var x0 = (((b.x - 4 - shift) % SPAN) + SPAN) % SPAN;
      for (var rep = 0; rep < 2; rep++) {
        var x = x0 - rep * SPAN;
        if (x + b.w < 0 || x > LW) continue;
        ctx.fillStyle = col; ctx.fillRect(x, top, b.w, Math.max(0, LH - top));
        if (b.roof === 1) { ctx.fillRect(x + (b.w >> 1), top - 8, 1, 8); }
        else if (b.roof === 2) { ctx.fillRect(x + 2, top - 3, b.w - 4, 3); }
        if (litA > 0.05) {
          var r = rng(b.seed + 3); ctx.globalAlpha = litA;
          for (var wy = top + 4; wy < by - 3 && wy < LH; wy += 5) for (var wx = x + 2; wx < x + b.w - 2; wx += 4) {
            var v = r(); if (v < 0.42 && !(v < 0.07 && Math.sin(tsec * 0.9 + v * 400) > 0.55)) { ctx.fillStyle = v < 0.12 ? '#9ad0ff' : '#ffd96a'; ctx.fillRect(wx, wy, 2, 2); }
          }
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  /* ---------- tower pieces ---------- */
  function lobby(tx, y, t) {
    var x = tx, w = SE.RW * 3;
    R(x, y, w, SE.RH, '#c9b99a'); R(x, y, w, 3, '#262a47'); R(x, y + 3, w, 1, '#3c4270');
    for (var i = 4; i < w; i += 6) R(x + i, y + 4, 1, 32, '#bfae8e');
    R(x, y + 36, w, 4, '#a89878');
    R(x, y + 40, w, 4, '#6a6e8a'); for (var k = 0; k < w; k += 8) R(x + k, y + 40, 4, 2, '#8a8eaa');
    // glass door
    var dx = x + 68, open = street.doorOpen > 0;
    R(dx - 2, y + 12, 36, 28, '#2b2f55'); R(dx, y + 14, 32, 26, '#7fd0ff'); R(dx, y + 14, 32, 4, '#a8e2ff');
    R(dx + 15, y + 14, 2, 26, '#2b2f55');
    if (open) { R(dx + 3, y + 14, 10, 26, '#bff'); R(dx + 19, y + 14, 10, 26, '#bff'); }
    A(0.22); R(dx + 4, y + 16, 3, 20, '#fff'); R(dx + 20, y + 16, 3, 20, '#fff'); A(1);
    // sign
    R(dx - 4, y + 4, 40, 8, '#14183a'); R(dx - 3, y + 5, 38, 6, '#2b2f6b');
    art.text(ctx, 'SKYLINE', dx + 2, y + 6, fl(1.5) ? '#ffd23f' : '#fff3a0', '#14183a');
    // desk
    R(x + 6, y + 30, 34, 10, '#6a4426'); R(x + 6, y + 30, 34, 2, '#e8d2a8'); R(x + 20, y + 24, 8, 6, '#222'); R(x + 21, y + 25, 6, 4, '#5fd0ff');
    // plants & bench
    R(x + 142, y + 34, 4, 6, '#b5651d'); R(x + 141, y + 26, 6, 8, '#3fc15a'); R(x + 143, y + 22, 2, 5, '#52d870');
    R(x + 8, y + 12, 14, 8, '#14183a'); R(x + 9, y + 13, 12, 6, '#2b2f6b'); art.text(ctx, 'INFO', x + 10, y + 14, '#fff', '#14183a');
    R(x + 110, y + 36, 24, 3, '#8a5a34'); R(x + 112, y + 39, 2, 1, '#5a3920'); R(x + 130, y + 39, 2, 1, '#5a3920');
    R(x + 108, y + 12, 8, 10, '#14183a'); R(x + 109, y + 13, 6, 8, '#e8505b');
  }
  function A(a) { ctx.globalAlpha = a; }
  function fl(p) { return Math.floor(tsec * p) % 2 === 0; }


  /* ---------- Phase 3: room ambience (cheap light + life layered on top of the room art) ---------- */
  var AMB = ['#ff7a59', '#4fb3ff', '#ffd23f', '#7be07b', '#d68bff'];
  function ambient(r, x, y, seed) {
    var Tp = SE.TYPES[r.t], cat = Tp.cat, lv = r.lv, nt = SE.sky.night, ph = tsec + seed * 1.7;
    // ceiling lights: more fixtures as the room is upgraded; a soft cone of light falls below them
    var lights = lv >= 5 ? [14, 28, 42] : lv >= 3 ? [18, 38] : [28];
    for (var li = 0; li < lights.length; li++) {
      var lx = x + lights[li];
      R(lx - 3, y + 4, 7, 1, '#fff6c8'); R(lx - 2, y + 5, 5, 1, '#ffe9a0');
      A(0.05 + 0.08 * nt); R(lx - 3, y + 6, 7, 3, '#ffe9a0'); R(lx - 5, y + 9, 11, 3, '#ffe9a0'); A(1);
    }
    if (cat === 'home') {
      if (lv >= 3) { var tv = Math.floor(ph * 3) % 3; A(0.5 + 0.25 * nt); R(x + 46, y + 25, 5, 3, ['#7fd0ff', '#b8f0ff', '#9aa8ff'][tv]); A(1); }
    } else if (cat === 'office') {
      var on = Math.floor(ph * 1.5) % 3;
      for (var k = 0; k < 3; k++) R(x + 6 + k * 3, y + 37, 2, 1, k === on ? '#ffd23f' : '#3fe07a');
    } else if (cat === 'food') {
      for (var k2 = 0; k2 < 2; k2++) {
        var f2 = ((ph * 0.7 + k2 * 0.5) % 1), sy = y + 27 - Math.floor(f2 * 9);
        A(0.55 * (1 - f2)); R(x + 12 + k2 * 5 + Math.floor(Math.sin(ph * 2 + k2) * 1.5), sy, 2, 2, '#fff'); A(1);
      }
    } else if (cat === 'fun') {
      for (var k3 = 0; k3 < 4; k3++) R(x + 5 + k3 * 14, y + 8, 2, 2, AMB[(Math.floor(ph * 2.2) + k3 * 2) % 5]);
    } else if (r.t === 'generator') {
      for (var k4 = 0; k4 < 2; k4++) { var f4 = ((ph * 0.5 + k4 * 0.5) % 1); A(0.5 * (1 - f4)); R(x + 47 + Math.floor(Math.sin(ph + k4) * 2), y + 20 - Math.floor(f4 * 12), 3, 3, '#aab0c0'); A(1); }
    }
    if (cat === 'supply') R(x + 50, y + 6, 2, 2, fl(1.2) ? '#58ff8a' : '#1d7a40');
  }

  function drawRoom(r, fi, si, x, y) {
    var f = G.S().floors[fi], now = Date.now();
    if (f.end > 0) {
      var fr = 1 - (f.end - now) / f.total;
      art.building(ctx, x, y, tsec, clamp(fr, 0, 1), 0);
      return;
    }
    if (!r) {
      art.empty(ctx, x, y);
      if (V.highlightEmpty) {
        var pa = 0.35 + 0.3 * Math.sin(tsec * 6);
        A(pa); R(x + 1, y + 3, 54, 37, '#3ddc84'); A(1);
        R(x + 1, y + 3, 54, 1, '#3ddc84'); R(x + 1, y + 39, 54, 1, '#3ddc84'); R(x + 1, y + 3, 1, 37, '#3ddc84'); R(x + 54, y + 3, 1, 37, '#3ddc84');
        R(x + 22, y + 17, 12, 4, '#fff'); R(x + 26, y + 13, 4, 12, '#fff');
      }
      return;
    }
    if (r.end > 0) {
      var frac = clamp(1 - (r.end - now) / r.total, 0, 1);
      art.building(ctx, x, y, tsec, frac, 0);
      var secs = Math.ceil((r.end - now) / 1000);
      var label = SE.fmtTime(secs).replace(/ /g, '');
      art.text(ctx, label, x + 28 - Math.floor(art.textW(label) / 2), y + 24, '#fff', '#14183a');
      // hammering worker
      var lk = slotState(r);
      if (!lk.worker) lk.worker = art.newLook('worker');
      art.person(ctx, x + 14 + Math.floor(Math.sin(tsec * 0.8 + si) * 6 + 6), y + 38, lk.worker, tsec, 1, 'hammer');
      return;
    }
    var T = r.t, lv = r.lv;
    art.roomBack(ctx, T, x, y, tsec, lv);
    if (r.working) art.roomDeco(ctx, r.t, x, y, tsec, lv, 'back');
    var s = slotState(r);
    for (var i = 0; i < s.people.length; i++) {
      var p = s.people[i], moving = p.state === 'walk';
      var sp = p.spot || {};
      var pose = moving ? ((T === 'gym' || T === 'arcade') ? 'walk' : 'walk') : (sp.pose || 'stand');
      var fy = y + 40 + (moving ? 0 : (sp.dy || 0));
      art.person(ctx, x + p.x, fy, p.look, tsec, p.dir, pose);
    }
    art.roomFront(ctx, T, x, y, tsec, lv);
    if (r.working) art.roomDeco(ctx, r.t, x, y, tsec, lv, 'front');
    if (r.working) ambient(r, x, y, fi * 3 + si);
    // depth: soft shadows in the corners, warm glow at night
    A(0.2); R(x + 1, y + 4, 2, 36, '#000'); R(x + 53, y + 4, 2, 36, '#000'); R(x + 1, y + 4, 54, 2, '#000');
    A(0.1); R(x + 3, y + 4, 2, 36, '#000'); R(x + 51, y + 4, 2, 36, '#000'); R(x + 1, y + 6, 54, 2, '#000'); A(1);
    if (r.working && SE.sky.night > 0.25) { A(0.07 * SE.sky.night); R(x + 1, y + 4, 54, 36, '#ffd890'); A(1); }
    if (!r.working) {
      A(0.58); R(x + 1, y + 3, 54, 37, '#0a0c1e'); A(1);
      var by = Math.floor(Math.abs(Math.sin(tsec * 4)) * 3);
      var cx = x + 24, cy = y + 14 - by;
      R(cx + 4, cy, 1, 1, '#14183a');
      for (var j = 0; j < 8; j++) { var w = 1 + j * 2 > 15 ? 15 : 1 + j * 2; R(cx + 4 - (w >> 1), cy + j, w, 1, j === 0 || j === 7 ? '#14183a' : '#ffd23f'); }
      R(cx + 4, cy + 2, 1, 3, '#14183a'); R(cx + 4, cy + 6, 1, 1, '#14183a');
      var rs = r.reason === 'power' ? 'POWER' : r.reason === 'water' ? 'WATER' : 'P+W';
      art.text(ctx, rs, x + 28 - Math.floor(art.textW(rs) / 2), y + 26, '#ff8a8a', '#14183a');
    } else if (r.inc > 0) {
      var txt = '+' + SE.fmt(r.inc), w = art.textW(txt) + 9, ox = (si === 0 && SE.elev && SE.elev.cars() > 0) ? SHAFT : 0;
      R(x + 2 + ox, y + 5, w, 8, '#14183a'); R(x + 3 + ox, y + 6, w - 2, 6, '#232a5c');
      R(x + 4 + ox, y + 7, 3, 3, '#ffd23f'); P2(x + 4 + ox, y + 7, '#fff6a8');
      art.text(ctx, txt, x + 8 + ox, y + 7, '#9bffb0', '#0a0c1e');
    }
    if (lv > 1) {
      var lt = 'L' + lv, lw = art.textW(lt) + 3;
      R(x + 53 - lw, y + 32, lw, 7, '#14183a'); art.text(ctx, lt, x + 54 - lw, y + 33, '#ffd23f');
    }
    if (V.selected && V.selected.fi === fi && V.selected.si === si) {
      var q = fl(4) ? '#fff' : '#3ddc84';
      R(x, y + 2, 56, 1, q); R(x, y + 41, 56, 1, q); R(x, y + 2, 1, 40, q); R(x + 55, y + 2, 1, 40, q);
    }
  }
  function P2(x, y, c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }

  function line(x0, y0, x1, y1, col) {
    ctx.fillStyle = col;
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, er = dx - dy;
    for (var n = 0; n < 400; n++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * er;
      if (e2 > -dy) { er -= dy; x0 += sx; }
      if (e2 < dx) { er += dx; y0 += sy; }
    }
  }

  function drawRoofAndCrane(tx, ry) {
    var wTower = SE.RW * 3;
    // roof slab + parapet
    R(tx - 3, ry - 3, wTower + 6, 3, '#3a4070'); R(tx - 3, ry - 3, wTower + 6, 1, '#5a62a0');
    for (var i = 0; i < wTower + 6; i += 4) R(tx - 3 + i, ry - 6, 3, 3, '#2c3160');
    // rooftop gear
    R(tx + 6, ry - 14, 12, 8, '#7a8aa8'); R(tx + 6, ry - 14, 12, 2, '#aab8d0'); R(tx + 8, ry - 6, 2, 3, '#555'); R(tx + 14, ry - 6, 2, 3, '#555');
    R(tx + 22, ry - 10, 8, 4, '#888'); R(tx + 24, ry - 12, 4, 2, '#aaa');
    R(tx + 60, ry - 30, 2, 24, '#8a93ad'); P2(tx + 60, ry - 31, fl(1.2) ? '#ff3b3b' : '#661');
    R(tx + 55, ry - 20, 12, 1, '#8a93ad'); R(tx + 57, ry - 12, 8, 1, '#8a93ad');
    // scaffolding on right (top 2 floors)
    var sx = tx + wTower + 3, sh = SE.RH * 2 + 10;
    R(sx, ry - 20, 2, sh + 20, '#e0a020'); R(sx + 6, ry - 20, 2, sh + 20, '#e0a020');
    for (var k = 0; k < 6; k++) { var yy = ry - 18 + k * 18; R(sx, yy, 8, 2, '#c98a14'); line(sx + 1, yy + 2, sx + 7, yy + 16, '#e0a020'); }
    R(sx - 1, ry - 2, 10, 2, '#8a6a3a');
    var wk = street.scaf || (street.scaf = [art.newLook('worker'), art.newLook('worker')]);
    art.person(ctx, sx + 4, ry - 2, wk[0], tsec, 1, 'hammer');
    art.person(ctx, sx + 4, ry + 16, wk[1], tsec, -1, 'hammer');
    // crane
    var mx = tx + 128, top = ry - 62;
    R(mx, top, 1, ry - top, '#e0a020'); R(mx + 5, top, 1, ry - top, '#e0a020'); R(mx - 2, ry - 3, 10, 3, '#555');
    for (var b = ry - 8; b > top + 3; b -= 6) { line(mx, b, mx + 5, b - 6, '#c98a14'); line(mx + 5, b, mx, b - 6, '#c98a14'); R(mx, b, 6, 1, '#e0a020'); }
    R(mx - 2, top - 6, 10, 6, '#ff9b3d'); R(mx - 2, top - 6, 10, 1, '#ffc27a'); R(mx, top - 4, 4, 3, '#bfe8ff');
    var jy = top - 9;
    R(mx - 112, jy, 140, 1, '#e0a020'); R(mx - 112, jy + 3, 140, 1, '#e0a020');
    for (var jx = mx - 110; jx < mx + 24; jx += 6) { line(jx, jy + 3, jx + 3, jy, '#c98a14'); line(jx + 3, jy, jx + 6, jy + 3, '#c98a14'); }
    R(mx + 14, jy - 1, 12, 7, '#666'); R(mx + 14, jy - 1, 12, 1, '#999');
    var ax = mx + 3, ay = jy - 22; R(ax, ay, 1, 22, '#e0a020');
    line(ax, ay, mx - 110, jy, '#9a7010'); line(ax, ay, mx + 24, jy, '#9a7010');
    P2(ax, ay - 1, fl(1.3) ? '#ff3b3b' : '#612');
    // trolley, cable, hook, load
    var tp = (Math.sin(tsec * 0.35) * 0.5 + 0.5), trx = Math.round(mx - 100 + tp * 80);
    R(trx - 2, jy + 4, 5, 2, '#444');
    var cl = 14 + Math.round((Math.sin(tsec * 0.6) * 0.5 + 0.5) * 18), sw = Math.round(Math.sin(tsec * 1.6) * 1.5);
    R(trx, jy + 6, 1, cl, '#222');
    R(trx + sw - 1, jy + 6 + cl, 4, 2, '#ffd23f'); R(trx + sw, jy + 8 + cl, 2, 1, '#ffd23f');
    if (Math.sin(tsec * 0.6 + 1) > -0.2) { R(trx + sw - 6, jy + 9 + cl, 14, 3, '#c0392b'); R(trx + sw - 6, jy + 9 + cl, 14, 1, '#e8645a'); R(trx + sw - 3, jy + 7 + cl, 1, 2, '#222'); R(trx + sw + 5, jy + 7 + cl, 1, 2, '#222'); }
  }

  function hsh(n) { var q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); }
  // everything on the street is anchored to the world (offX = screen x of world x 0), so it slides when you pan
  function drawGround(y0) {
    var ox = offX, night = SE.sky.night;
    // sidewalk with paving joints + bevel
    R(0, y0, LW, 7, '#8087a6'); R(0, y0, LW, 1, '#a6adcc');
    var m = ((ox % 10) + 10) % 10; for (var i = m - 10; i < LW; i += 10) { R(i, y0 + 3, 1, 4, '#6e7494'); R(i + 5, y0 + 1, 1, 2, '#8d94b4'); }
    R(0, y0 + 5, LW, 1, '#757c9c');
    // curb with a highlight, then the road with asphalt grain, lane dashes and gutter
    R(0, y0 + 7, LW, 1, '#b4bad4'); R(0, y0 + 8, LW, 2, '#4a4f6e');
    R(0, y0 + 9, LW, 24, '#2a2d44');
    var w0 = Math.floor(-ox / 5) * 5;
    for (var gx = w0; gx < w0 + LW + 10; gx += 5) { var hv = hsh(gx); if (hv > 0.45) R(ox + gx + ((hv * 4) | 0), y0 + 11 + ((hsh(gx + 3) * 20) | 0), 1, 1, hv > 0.8 ? '#3a3e5c' : '#23263c'); }
    R(0, y0 + 9, LW, 1, '#383c5a'); R(0, y0 + 31, LW, 2, '#1f2238');
    var m2 = ((ox % 14) + 14) % 14; for (var d = m2 - 14; d < LW; d += 14) R(d, y0 + 20, 8, 1, '#ffd23f');
    // zebra crossings in front of the lots
    [-94, 274].forEach(function (cw) { var zx = ox + cw - 7; if (zx > LW || zx < -16) return; for (var z = 0; z < 24; z += 3) R(zx, y0 + 10 + z, 14, 2, '#d8dcee'); });
    // soil below the street (the first look at the future underground levels)
    var depth = 33, bands = ['#2a2233', '#262033', '#221c30', '#1d1829', '#191525', '#15111f'];
    for (var sb = 0; sb < bands.length; sb++) { R(0, y0 + depth, LW, 26, bands[sb]); depth += 26; }
    R(0, y0 + depth, LW, 400, '#120f1c');
    R(0, y0 + 33, LW, 1, '#3a2f45');
    var p0 = Math.floor(-ox / 6) * 6;
    for (var pg = p0; pg < p0 + LW + 12; pg += 6) { var ph2 = hsh(pg + 7); if (ph2 > 0.35) { var py = y0 + 36 + ((hsh(pg + 11) * 150) | 0); R(ox + pg, py, 2 + ((ph2 * 2) | 0), 1 + ((ph2 * 2) | 0), ph2 > 0.8 ? '#4a3f5a' : '#342c44'); } }
    // street lamps with warm pools of light at night
    var l0 = Math.floor((-ox - 20) / 70) * 70 + 12;
    for (var l = l0; l < l0 + LW + 140; l += 70) {
      var lx = ox + l; if (lx < -10 || lx > LW + 10) continue;
      R(lx, y0 - 16, 1, 16, '#555a78'); R(lx - 2, y0 - 17, 6, 2, '#555a78'); R(lx - 1, y0 - 1, 3, 1, '#444866');
      if (night > 0.3) { A(0.25 * night); R(lx - 7, y0 - 15, 17, 14, '#ffe9a8'); A(0.12 * night); R(lx - 12, y0, 27, 7, '#ffe9a8'); A(1); R(lx - 1, y0 - 15, 4, 1, '#fff3b0'); }
    }
    // hydrant + mailbox between the tower and the lots, and bushes at the far ends
    var hx = ox + 178; R(hx, y0 - 4, 3, 4, '#d9363e'); R(hx - 1, y0 - 3, 5, 1, '#d9363e'); R(hx, y0 - 5, 3, 1, '#ff6b6b');
    var mx = ox - 3; R(mx - 3, y0 - 6, 5, 6, '#2f66c9'); R(mx - 3, y0 - 6, 5, 1, '#5b8de6'); R(mx - 2, y0 - 8, 3, 2, '#2f66c9');
    [-188, 364, 378].forEach(function (bw) { var bx = ox + bw; if (bx < -14 || bx > LW + 14) return; R(bx, y0 - 5, 9, 5, '#2a8a45'); R(bx + 1, y0 - 7, 7, 3, '#34a455'); R(bx + 2, y0 - 7, 2, 1, '#5fd27a'); });
  }
  function drawCars(y0, dt) {
    for (var i = 0; i < street.cars.length; i++) {
      var c = street.cars[i];
      c.x += c.v * c.dir * dt; if (c.dir > 0 && c.x > 560) c.x = -420; if (c.dir < 0 && c.x < -420) c.x = 560;
      var sx = offX + c.x; if (sx < -30 || sx > LW + 20) continue;
      var y = y0 + (c.dir > 0 ? 22 : 12);
      if (c.kind === 'bus') {      // city bus: long body, row of windows, stop lights
        A(0.35); R(sx + 1, y + 6, 27, 2, '#05060f'); A(1);
        R(sx, y - 4, 28, 9, c.col); R(sx, y - 4, 28, 1, 'rgba(255,255,255,0.3)'); R(sx, y + 4, 28, 1, 'rgba(0,0,0,0.25)');
        for (var bw = 0; bw < 5; bw++) R(sx + 2 + bw * 5, y - 3, 4, 3, '#bfe8ff');
        R(sx + (c.dir > 0 ? 24 : 1), y - 3, 3, 5, '#8fd0ff');
        R(sx + 3, y + 5, 4, 2, '#111'); R(sx + 20, y + 5, 4, 2, '#111');
        var bh = c.dir > 0 ? sx + 28 : sx - 1; R(bh, y + 1, 1, 2, '#fff6a8'); R(c.dir > 0 ? sx - 1 : sx + 28, y + 1, 1, 2, '#d9363e');
        if (SE.sky.night > 0.3) { A(0.16); R(c.dir > 0 ? bh : bh - 9, y, 10, 4, '#fff6a8'); A(1); R(sx + 2, y - 3, 24, 3, '#ffe9a0'); }
        continue;
      }
      A(0.35); R(sx + 1, y + 6, 14, 2, '#05060f'); A(1);                              // ground shadow
      R(sx, y, 15, 5, c.col); R(sx + 3, y - 3, 9, 3, c.col); R(sx + 4, y - 2, 7, 2, '#bfe8ff'); R(sx + 7, y - 3, 1, 3, c.col);
      R(sx, y, 15, 1, 'rgba(255,255,255,0.28)'); R(sx, y + 4, 15, 1, 'rgba(0,0,0,0.25)'); R(sx + 4, y - 2, 3, 1, '#fff');
      R(sx + 2, y + 5, 3, 2, '#111'); R(sx + 10, y + 5, 3, 2, '#111'); R(sx + 3, y + 5, 1, 1, '#777'); R(sx + 11, y + 5, 1, 1, '#777');
      var hx = c.dir > 0 ? sx + 15 : sx - 1; R(hx, y + 1, 1, 2, '#fff6a8'); R(c.dir > 0 ? sx - 1 : sx + 15, y + 1, 1, 2, '#d9363e');
      if (SE.sky.night > 0.3) { A(0.18); R(c.dir > 0 ? hx : hx - 9, y, 10, 4, '#fff6a8'); A(1); }
    }
  }
  function drawPeds(y0, dt) {
    var doorX = SE.TX + 68 + 16;      // world x of the lobby door
    street.doorOpen = Math.max(0, (street.doorOpen || 0) - dt);
    for (var i = 0; i < street.peds.length; i++) {
      var p = street.peds[i];
      p.x += p.dir * p.v * dt;
      if (p.door && Math.abs(p.x - doorX) < 2 && p.alpha === 1) { p.entering = true; }
      if (p.entering) { p.alpha -= dt * 1.5; street.doorOpen = 0.8; if (p.alpha <= 0) { street.peds[i] = newPed(p.dir > 0 ? -250 : 440); street.peds[i].dir = p.dir > 0 ? 1 : -1; continue; } }
      if (p.x > 450 || p.x < -260) { street.peds[i] = newPed(p.dir > 0 ? -250 : 440); street.peds[i].dir = p.dir; continue; }
      var psx = offX + p.x; if (psx < -8 || psx > LW + 8) continue;
      A(Math.max(0, p.alpha)); art.person(ctx, psx, y0 + 5, p.look, tsec, p.dir, 'walk'); A(1);
    }
  }

  /* ---------- sparkles and dust (upgrades, completed buildings) ---------- */
  var parts = [];
  V.burst = function (wx, wy, kind) {
    var n = kind === 'dust' ? 8 : 16;
    for (var i = 0; i < n && parts.length < 140; i++) {
      var a = Math.random() * Math.PI * 2, sp = (kind === 'dust' ? 6 : 14) + Math.random() * 14;
      parts.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'dust' ? 2 : 10), life: 0.7 + Math.random() * 0.6, max: 1.3, kind: kind,
        col: kind === 'dust' ? '#d8cdb0' : (kind === 'done' ? ['#6dff8f', '#fff', '#b8ffd0'][i % 3] : ['#ffd23f', '#fff6a8', '#fff', '#ffa31a'][i % 4]) });
    }
    if (kind !== 'dust') parts.push({ x: wx, y: wy, vx: 0, vy: 0, life: 0.5, max: 0.5, kind: 'ring', col: kind === 'done' ? '#6dff8f' : '#ffd23f' });
  };
  function drawParts(dt, ct) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      var sx = Math.round(offX + p.x), sy = Math.round(p.y - ct), t = p.life / p.max;
      if (p.kind === 'ring') { var rr = Math.round((1 - t) * 20); A(t); R(sx - rr, sy - rr, rr * 2 + 1, 1, p.col); R(sx - rr, sy + rr, rr * 2 + 1, 1, p.col); R(sx - rr, sy - rr, 1, rr * 2 + 1, p.col); R(sx + rr, sy - rr, 1, rr * 2 + 1, p.col); A(1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'dust' ? -2 : 26) * dt;
      A(Math.min(1, t * 1.6)); R(sx, sy, p.kind === 'dust' ? 2 : (t > 0.5 ? 2 : 1), p.kind === 'dust' ? 2 : (t > 0.5 ? 2 : 1), p.col); A(1);
    }
  }
  SE.on('upgraded', function (r) { V.burst(SE.TX + r.si * SE.RW + 28, -(r.fi + 2) * SE.RH + 22, 'upgrade'); });
  SE.on('placed', function (p) { V.burst(SE.TX + p.si * SE.RW + 28, -(p.fi + 2) * SE.RH + 36, 'dust'); });
  SE.on('done', function (d) {
    if (d.ug) { V.burst(SE.TX + 84, SE.UG_TOP + SE.UG_ORDER.indexOf(d.ug) * SE.UG_H + 24, 'done'); }
    else if (d.city) { var pd = SE.PLOTS[d.city]; V.burst(pd.x + pd.w / 2, -14, 'done'); }
    else if (d.floor) { V.burst(SE.TX + 84, -(d.fi + 2) * SE.RH + 22, 'done'); }
    else V.burst(SE.TX + d.si * SE.RW + 28, -(d.fi + 2) * SE.RH + 22, 'done');
  });
  SE.on('ug', function (e) {
    var i = SE.UG_ORDER.indexOf(e.id), cy = SE.UG_TOP + i * SE.UG_H + 24;
    if (e.what === 'dig') { SE.ugArt.trigger(e.id); V.burst(SE.TX + 84, cy, 'dust'); V.burst(SE.TX + 40, cy + 6, 'dust'); V.burst(SE.TX + 130, cy + 6, 'dust'); }
    else V.burst(SE.TX + 84, cy, e.what === 'upgrade' ? 'upgrade' : 'dust');
  });
  SE.on('city', function (e) { var pd = SE.PLOTS[e.id]; V.burst(pd.x + pd.w / 2, -16, e.what === 'upgrade' ? 'upgrade' : 'dust'); });

  /* ---------- edge arrows: tap to travel to the neighbouring lots ---------- */
  function arrowTargets() {
    // which way each edge arrow goes right now
    var t = { left: null, right: null, lt: '', rt: '' };
    if (Math.abs(camX) < 40) { t.left = -CAMX; t.right = CAMX; t.lt = 'SHOPS'; t.rt = 'PARK'; }
    else if (camX > 40) { t.left = 0; t.lt = 'TOWER'; }
    else { t.right = 0; t.rt = 'TOWER'; }
    return t;
  }
  function arrowHit(lx, ly) {
    var y0 = -Math.round(camTop), t = arrowTargets();
    if (ly < y0 - 40 || ly > y0 + 6) return null;
    if (lx < 22 && t.left !== null) return t.left;
    if (lx > LW - 22 && t.right !== null) return t.right;
    return null;
  }
  function drawArrows(y0) {
    var t = arrowTargets(), pulse = 0.6 + 0.4 * Math.sin(tsec * 4);
    function arrow(x, dir, label) {
      var cy = y0 - 22;
      A(0.85); R(x, cy - 9, 21, 19, '#14183a'); A(1);
      A(pulse);
      for (var k = 0; k < 4; k++) { var h = 7 - 2 * k, xx = dir > 0 ? x + 8 + k * 2 : x + 12 - k * 2; R(xx, cy - 5 - (h >> 1) + 3, 2, h, '#ffd23f'); }
      A(1);
      var tw = art.textW(label);
      art.text(ctx, label, x + 10 - (tw >> 1), cy + 3, '#fff', '#14183a');
    }
    if (t.left !== null) arrow(1, -1, t.lt);
    if (t.right !== null) arrow(LW - 22, 1, t.rt);
  }

  /* ---------- underground levels ---------- */
  var ugAcc = {};
  function ugInfo(id) {
    var k = SE.UG[id], st = SE.ug.state(id), p = SE.ug.get(id), C = G.C(), now = Date.now();
    var o = { id: id, n: k.n, short: k.short, state: st, lv: p ? p.lv : 0, closed: !!(p && p.closed), inc: (C.ugInc && C.ugInc[id]) || 0, dig: k.dig, cost: k.cost, unlock: k.unlock,
      prev: SE.ug.prevId(id) ? SE.UG[SE.ug.prevId(id)].short : '', frac: 0, secs: 0 };
    if (st === 'building') { o.frac = clamp(1 - (p.end - now) / p.total, 0, 1); o.secs = Math.ceil((p.end - now) / 1000); }
    return o;
  }
  function drawUG(y0, tx, dt) {
    var top = y0 + SE.UG_TOP, depth = SE.UG_ORDER.length * SE.UG_H;
    if (top > LH + 10 || top + depth < -10) return;
    // concrete shaft walls around the chambers
    R(tx - 3, top, 3, depth, '#2c3160'); R(tx - 3, top, 1, depth, '#454c8c'); R(tx + 168, top, 3, depth, '#2c3160'); R(tx + 170, top, 1, depth, '#1b1e36');
    R(tx - 6, top + 2, 2, depth - 2, '#59627f');
    for (var i = 0; i < SE.UG_ORDER.length; i++) {
      var ly = top + i * SE.UG_H;
      if (ly > LH || ly + SE.UG_H < 0) continue;
      var id = SE.UG_ORDER[i], info = ugInfo(id);
      SE.ugArt.draw(ctx, info, tx, ly, tsec, dt);
      R(tx, ly, 168, 2, '#3a3550'); R(tx, ly, 168, 1, '#5a5478');        // slab between the levels
      if (info.state === 'built' && info.inc > 0 && !info.closed) {          // little coin popups, like the tower rooms
        var a = ugAcc[id] || (ugAcc[id] = { acc: 0, tm: 2 + Math.random() * 3 });
        a.acc += info.inc / 60 * dt; a.tm -= dt;
        if (a.tm <= 0) { if (a.acc >= 1) { popups.push({ x: SE.TX + 20 + Math.random() * 130, y: SE.UG_TOP + i * SE.UG_H + 14, vy: -9, txt: '+' + SE.fmt(a.acc), life: 1.6, col: '#ffe66a' }); a.acc = 0; } a.tm = 4 + Math.random() * 4; }
      }
    }
    R(tx - 6, top + depth, 180, 3, '#1b1830'); R(tx - 6, top + depth, 180, 1, '#454c8c');   // foundation
  }
  // depth navigator: a thin strip of chips on the right edge (T = top, G = street, B1..B5 = underground)
  var NAVCH = null;
  function navList() {
    var l = [{ k: 'T', go: function () { V.focusTop(false); } }, { k: 'G', go: function () { V.focusGround(); V.panTo(0); } }];
    SE.UG_ORDER.forEach(function (id) { l.push({ k: 'B' + SE.UG[id].n, id: id, go: function () { V.focusUG(id); } }); });
    return l;
  }
  function navBox() { var l = navList(), h = l.length * 10; return { l: l, x: LW - 14, y: Math.floor((hudL + LH - navL) / 2 - h / 2) + 4, h: h }; }
  function navHit(lx, ly) {
    var b = navBox();
    if (lx < b.x - 1 || lx > LW || ly < b.y || ly >= b.y + b.h) return null;
    return b.l[Math.floor((ly - b.y) / 10)].go;
  }
  function drawNav() {
    var b = navBox(), vy = camTop + (hudL + LH - navL) / 2, cur;
    if (vy > SE.UG_TOP) cur = 2 + clamp(Math.floor((vy - SE.UG_TOP) / SE.UG_H), 0, SE.UG_ORDER.length - 1); else if (vy > -70) cur = 1; else cur = 0;
    A(0.8); R(b.x - 1, b.y - 1, 14, b.h + 1, '#0a0f2c'); A(1);
    for (var i = 0; i < b.l.length; i++) {
      var it = b.l[i], yy = b.y + i * 10, on = i === cur, ok = !it.id || SE.ug.dug(it.id);
      R(b.x, yy, 12, 9, on ? '#4aa8ff' : '#1b2a5e'); if (on) R(b.x, yy, 12, 1, '#a8d4ff');
      art.text(ctx, it.k, b.x + 6 - (art.textW(it.k) >> 1), yy + 2, on ? '#fff' : (ok ? '#c8d2ff' : '#5a6498'), null);
    }
  }


  /* ---------- elevator (Phase 3): glass shaft over the left edge of slot 0, cars shuttle inside their zones ---------- */
  var SHAFT = 9, ecars = [];
  function elevSim(nF, dt) {
    var E = SE.elev, cars = E.cars(), spdL = E.get().spd, up = !E.get().closed;
    while (ecars.length > cars) ecars.pop();
    for (var k = 0; k < cars; k++) {
      var z = E.zone(k, nF, cars), lo = k === 0 ? -1 : z.lo, hi = Math.max(lo, z.hi), c = ecars[k];
      if (!c) c = ecars[k] = { f: lo, to: lo, wait: 0.4 + k * 0.7, open: 0, riders: 0 };
      if (c.f < lo) c.f = lo; if (c.f > hi) c.f = hi; if (c.to < lo || c.to > hi) c.to = c.f;
      if (!up) { c.open = Math.max(0, c.open - dt * 2); c.riders = 0; continue; }
      var speed = 1.1 + spdL * 0.28, dwell = Math.max(0.5, 1.5 - spdL * 0.12);
      if (c.f !== c.to) {
        c.open = Math.max(0, c.open - dt * 4);
        if (c.open <= 0) { var d = c.to - c.f, stp = speed * dt; if (Math.abs(d) <= stp) { c.f = c.to; c.wait = dwell; c.riders = 0; } else c.f += Math.sign(d) * stp; }
      } else {
        c.open = Math.min(1, c.open + dt * 3);
        c.wait -= dt;
        if (c.wait <= 0.6 && c.riders === 0 && c.open >= 1) c.riders = 1 + Math.floor(Math.random() * Math.min(3, E.capacity()));   // boarding
        if (c.wait <= 0) { var t2 = lo + Math.floor(Math.random() * (hi - lo + 1)); if (t2 === c.f) t2 = c.f === hi ? lo : c.f + 1; c.to = Math.min(hi, Math.max(lo, t2)); c.wait = 0.1; }
      }
    }
  }
  function drawElevator(y0, tx, topScreen, nF) {
    var E = SE.elev; if (!E || E.cars() < 1) return;
    var cars = E.cars(), closed = E.get().closed, x = tx, bot = y0, h = bot - topScreen - SE.RH;
    R(x, topScreen + SE.RH, SHAFT, h, '#0d1424');
    R(x, topScreen + SE.RH, 1, h, '#5f7fa8'); R(x + SHAFT - 1, topScreen + SE.RH, 1, h, '#3b4f73');       // frame
    A(0.14); R(x + 2, topScreen + SE.RH, 1, h, '#9fd8ff'); A(1);                                         // glass shine
    // floor doors + indicator lights
    for (var f = -1; f < nF; f++) {
      var yb = y0 - (f + 1) * SE.RH; if (yb < -4 || yb - SE.RH > LH) continue;
      R(x + 1, yb - 2, SHAFT - 2, 1, '#2b3a58');
      var on = false; for (var q = 0; q < ecars.length; q++) if (ecars[q].f === f && ecars[q].open > 0.5) on = true;
      R(x + 3, yb - 26, 3, 1, on ? '#58ff8a' : '#2b3a58');
    }
    for (var k = 0; k < ecars.length; k++) {
      var c = ecars[k], yb2 = y0 - (c.f + 1) * SE.RH - 2, top = yb2 - 20;
      R(x + 4, topScreen + SE.RH, 1, Math.max(0, top - (topScreen + SE.RH)), '#3b4f73');                  // cable
      R(x + 1, top, 7, 20, closed ? '#5a5f70' : '#cfd8ea');                                               // car body
      R(x + 1, top, 7, 1, '#fff'); R(x + 1, top + 19, 7, 1, '#7d8aa8');
      var dw = Math.round((1 - c.open) * 3);                                                             // sliding doors
      R(x + 2, top + 2, 5, 16, '#27324d');                                                                // inside
      if (c.riders > 0 && c.open > 0.1) {
        var cols = ['#ff7a59', '#4fb3ff', '#ffd23f', '#7be07b'];
        for (var rr = 0; rr < Math.min(3, c.riders); rr++) { R(x + 2 + rr * 2, top + 11, 2, 3, cols[(rr + k) % 4]); R(x + 2 + rr * 2, top + 14, 2, 4, '#3a3f66'); }
      }
      R(x + 2, top + 2, dw, 16, '#9aa6c4'); R(x + 7 - dw, top + 2, dw, 16, '#9aa6c4');
      if (dw >= 3) R(x + 4, top + 2, 1, 16, '#6c7898');
      R(x + 3, top + 1, 3, 1, closed ? '#ff5d5d' : '#58ff8a');                                            // status lamp
    }
  }


  /* ---------- Phase 3: weather (rain / fog), switched off automatically on slow phones ---------- */
  var wth = { kind: 'clear', t: 0, next: 70 + Math.random() * 90, k: 0, slow: 0, off: false, ok: 0 };
  V.weather = function () { return { kind: wth.kind, k: wth.k, off: wth.off }; };
  V.weatherReset = function () { wth.off = false; wth.slow = 0; };
  V.setWeather = function (kind, dur) { wth.kind = kind; wth.t = 0; wth.next = dur || 60; };
  function weatherStep(dt) {
    if (dt > 0 && dt < 0.5) {                                  // performance guard: sustained slow frames turn weather off
      if (dt > 0.036) wth.slow += dt; else wth.slow = Math.max(0, wth.slow - dt * 0.5);
      if (wth.slow > 4) wth.off = true;
    }
    wth.t += dt;
    if (wth.t >= wth.next) {
      wth.t = 0;
      if (wth.kind !== 'clear') { wth.kind = 'clear'; wth.next = 80 + Math.random() * 120; }
      else { wth.kind = Math.random() < 0.65 ? 'rain' : 'fog'; wth.next = 35 + Math.random() * 40; }
    }
    var want = (wth.kind !== 'clear' && !wth.off) ? 1 : 0;
    wth.k += (want - wth.k) * Math.min(1, dt * 0.8);           // fade in / out
  }
  function drawWeather(y0) {
    if (wth.k < 0.03 || wth.off || y0 < -30) return;
    var k = wth.k;
    if (wth.kind === 'rain') {
      A(0.10 * k); R(0, 0, LW, LH, '#0a1230'); A(1);
      A(0.55 * k); ctx.fillStyle = '#9fc8ff';
      var n = Math.min(70, Math.floor(LW / 3));
      for (var i = 0; i < n; i++) {
        var x = (i * 37 + tsec * 14) % LW, y = (i * 53 + tsec * 120) % (LH + 8) - 4;
        ctx.fillRect(Math.floor(x), Math.floor(y), 1, 4);
      }
      A(1);
      A(0.5 * k); R(0, y0 + 4, LW, 1, '#7fa8e0'); A(1);                    // wet street shine
    } else {
      for (var b = 0; b < 4; b++) {
        var fy = y0 - 10 - b * 46 + Math.sin(tsec * 0.3 + b) * 3;
        A(0.16 * k); R(0, fy, LW, 14, '#cfd8ee'); A(0.10 * k); R(0, fy + 14, LW, 10, '#cfd8ee');
      }
      A(1);
    }
  }

  /* ---------- main render ---------- */
  V.render = function (dt) {
    if (!ctx) return;
    tsec += dt;
    if (camTarget !== null) { camTop += (camTarget - camTop) * Math.min(1, dt * 8); if (Math.abs(camTarget - camTop) < 0.4) { camTop = camTarget; camTarget = null; } }
    else if (Math.abs(vel) > 2) { camTop += vel * dt; vel *= Math.pow(0.06, dt); }
    else vel = 0;
    if (camXTarget !== null) { camX += (camXTarget - camX) * Math.min(1, dt * 8); if (Math.abs(camXTarget - camX) < 0.4) { camX = camXTarget; camXTarget = null; } }
    else if (Math.abs(velX) > 2) { camX += velX * dt; velX *= Math.pow(0.06, dt); }
    else velX = 0;
    var before = camTop, beforeX = camX; clampCam(); if (camTop !== before) vel = 0; if (camX !== beforeX) velX = 0;
    offX = offBase - Math.round(camX);
    camTop = Math.round(camTop * 2) / 2;
    updateSky();
    ctx.globalAlpha = 1;
    drawSky();
    drawCity(cityFar, 0.35); drawCity(cityNear, 0.6);
    var S = G.S(), C = G.C(), n = S.floors.length, tx = offX + SE.TX, ct = Math.round(camTop);
    var y0 = -ct;                       // ground line on screen
    drawGround(y0);
    for (var pl = 0; pl < SE.PLOT_ORDER.length; pl++) { var pdf = SE.PLOTS[SE.PLOT_ORDER[pl]]; SE.cityArt.drawPlot(ctx, pdf.id, offX + pdf.x, y0, tsec, SE.sky.night, dt); }
    drawUG(y0, tx, dt);

    // exterior walls
    var topScreen = (-(n + 1) * SE.RH) - ct;
    R(tx - 3, topScreen, 3, y0 - topScreen, '#2c3160'); R(tx - 3, topScreen, 1, y0 - topScreen, '#454c8c');
    R(tx + 168, topScreen, 3, y0 - topScreen, '#2c3160'); R(tx + 170, topScreen, 1, y0 - topScreen, '#1b1e36');
    for (var py = topScreen; py < y0; py += 8) { R(tx - 3, py, 1, 1, '#5a62a0'); }
    R(tx - 6, topScreen + 6, 2, y0 - topScreen - 6, '#59627f');   // pipe

    // lobby
    var ly = -SE.RH - ct;
    if (ly < LH && ly + SE.RH > 0) lobby(tx, ly, tsec);
    // street people inside lobby
    if (ly < LH && ly + SE.RH > 0) {
      for (var li = 0; li < street.lobby.length; li++) {
        var lp = street.lobby[li];
        if (lp.state === 'walk') { var ddx = lp.tx - lp.x; if (Math.abs(ddx) < 0.5) { lp.state = 'wait'; lp.timer = 2 + Math.random() * 5; } else { lp.x += Math.sign(ddx) * 10 * dt; lp.dir = ddx > 0 ? 1 : -1; } }
        else { lp.timer -= dt; if (lp.timer <= 0) { lp.tx = 12 + Math.random() * 140; lp.state = 'walk'; } }
        art.person(ctx, tx + lp.x, ly + 40, lp.look, tsec, lp.dir, lp.state === 'walk' ? 'walk' : 'stand');
      }
    }

    // floors
    C.list.forEach(function (r) { simRoom(r, dt, false); });
    for (var fi = 0; fi < n; fi++) {
      var fy = -(fi + 2) * SE.RH - ct;
      if (fy > LH || fy + SE.RH < 0) continue;
      for (var si = 0; si < 3; si++) {
        var r = S.floors[fi].slots[si];
        if (r) simRoom(r, dt, true);
        drawRoom(r, fi, si, tx + si * SE.RW, fy);
      }
      // exterior: slab edge, little balconies with railings and flower pots
      R(tx - 3, fy + SE.RH - 1, 174, 1, '#3a4070'); R(tx - 3, fy + SE.RH - 2, 174, 1, '#59627f');
      if (fi % 2 === 0) {
        R(tx - 9, fy + 36, 6, 1, '#7a84a6'); R(tx - 9, fy + 31, 1, 6, '#7a84a6'); R(tx - 9, fy + 31, 6, 1, '#9aa3c0'); R(tx - 7, fy + 32, 2, 2, '#3fc15a');
        R(tx + 171, fy + 36, 6, 1, '#7a84a6'); R(tx + 176, fy + 31, 1, 6, '#7a84a6'); R(tx + 171, fy + 31, 6, 1, '#9aa3c0'); R(tx + 173, fy + 32, 2, 2, '#ff6fb1');
      }
      // floor number tag
      if (!S.floors[fi].slots[0] || S.floors[fi].end > 0) art.text(ctx, String(fi + 1), tx + 3, fy + 33, '#5a62a8', null);
    }
    // dividers
    for (var dv = 1; dv < 3; dv++) R(tx + dv * SE.RW - 1, topScreen, 1, y0 - topScreen - SE.RH, 'rgba(10,12,30,0.55)');

    if (SE.elev && SE.elev.cars() > 0) { elevSim(n, dt); drawElevator(y0, tx, topScreen, n); }
    drawRoofAndCrane(tx, topScreen);
    drawCars(y0, dt); drawPeds(y0, dt);
    weatherStep(dt); drawWeather(y0);
    if (y0 < LH + 40 && y0 > -20) drawArrows(y0);
    drawNav();

    // bonus coin
    bonusT -= dt;
    if (!bonus && bonusT <= 0) {
      var dirR = Math.random() < 0.5;
      bonus = { x: dirR ? -10 : LW + 10, y: -(Math.floor(Math.random() * n) + 2) * SE.RH + 6, vx: dirR ? 16 : -16 };
    }
    if (bonus) {
      bonus.x += bonus.vx * dt;
      var bx = Math.round(bonus.x), byy = Math.round(bonus.y - ct + Math.sin(tsec * 4) * 2);
      if (bonus.x < -20 || bonus.x > LW + 20) { bonus = null; bonusT = 40 + Math.random() * 40; }
      else {
        R(bx - 4, byy - 3, 9, 7, '#14183a'); R(bx - 3, byy - 4, 7, 9, '#14183a');
        R(bx - 3, byy - 3, 7, 7, '#ffd23f'); R(bx - 2, byy - 2, 2, 2, '#fff6a8'); R(bx, byy - 2, 1, 5, '#e0902b'); R(bx - 2, byy, 5, 1, '#e0902b');
        if (fl(5)) { P2(bx + 6, byy - 5, '#fff'); P2(bx - 7, byy + 3, '#fff'); }
        A(0.2); R(bx - 8, byy - 8, 17, 15, '#ffd23f'); A(1);
      }
    }

    // popups
    for (var p = popups.length - 1; p >= 0; p--) {
      var pp = popups[p]; pp.life -= dt; pp.y += pp.vy * dt;
      if (pp.life <= 0) { popups.splice(p, 1); continue; }
      A(Math.min(1, pp.life * 2));
      var sy = Math.round(pp.y - ct), sw = art.textW(pp.txt);
      var ppx = Math.round(pp.x + offX);
      R(ppx - 3 - (sw >> 1), sy - 1, 5, 5, '#14183a'); R(ppx - 2 - (sw >> 1), sy, 3, 3, '#ffd23f');
      art.text(ctx, pp.txt, ppx + 3 - (sw >> 1), sy, pp.col, '#14183a');
      A(1);
    }
    drawParts(dt, ct);
    // night tint overlay (subtle)
    if (SE.sky.night > 0.2) { A(0.1 * SE.sky.night); R(0, 0, LW, LH, '#05061a'); A(1); }
  };

  // debug/test helper: where every visible person currently is
  V.peopleSnapshot = function () {
    var out = [];
    G.C().list.forEach(function (r) {
      var s = pmap.get(r); if (!s) return;
      s.people.forEach(function (p, i) { out.push({ k: r.fi + ':' + r.si + ':' + i, x: +p.x.toFixed(1), st: p.state, pose: (p.spot && p.spot.pose) || 'stand' }); });
    });
    return out;
  };
  V.popup = function (txt, fi, si, col) {
    popups.push({ x: SE.TX + si * SE.RW + 28, y: -(fi + 2) * SE.RH + 16, vy: -12, txt: txt, life: 1.8, col: col || '#fff' });
  };
  V.roomScreen = function (fi, si) { // css px center of room, for UI anchoring
    var rc = canvas.getBoundingClientRect();
    var lx = offX + SE.TX + si * SE.RW + 28, ly = -(fi + 2) * SE.RH + 22 - camTop;
    return { x: rc.left + lx * K / dpr, y: rc.top + ly * K / dpr };
  };
  V.visibleEmpty = function () {
    var S = G.S(), out = 0;
    for (var fi = 0; fi < S.floors.length; fi++) {
      var fy = -(fi + 2) * SE.RH - camTop; if (fy > LH || fy + SE.RH < 0) continue;
      S.floors[fi].slots.forEach(function (r) { if (!r && S.floors[fi].end <= 0) out++; });
    }
    return out;
  };
  V.firstEmpty = function () {
    var S = G.S();
    for (var fi = S.floors.length - 1; fi >= 0; fi--) {
      if (S.floors[fi].end > 0) continue;
      for (var si = 0; si < 3; si++) if (!S.floors[fi].slots[si]) return { fi: fi, si: si };
    }
    return null;
  };
})(window.SE);
