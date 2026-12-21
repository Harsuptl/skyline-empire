'use strict';
/* Skyline Empire - UI: HUD, panels (Build, Rooms, HQ, Upgrades), modals, toasts, sound */
(function (SE) {
  var UI = SE.ui = {};
  var G = SE.game, V = SE.view, art = SE.art, fmt = SE.fmt;
  function $(id) { return document.getElementById(id); }
  var sheetName = null, tabs = { build: 'all', hq: 'missions' }, placing = null, pendingSlot = null, modalLock = false, audio = null;
  var last = {};

  function ic(n, s, cls) { return art.iconImg(n, s || 2, cls); }
  function S() { return G.S(); }

  /* ---------------- sound ---------------- */
  var SEQ = {
    click: [[520, .05]], coin: [[880, .06], [1320, .09]], build: [[330, .08], [440, .08], [330, .1]],
    done: [[523, .1], [659, .1], [784, .16]], upgrade: [[440, .07], [660, .07], [880, .12]],
    level: [[523, .1], [659, .1], [784, .1], [1046, .22]], error: [[170, .16]]
  };
  function sfx(kind) {
    var st = S(); if (!st || !st.sound) return;
    var seq = SEQ[kind]; if (!seq) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime;
      seq.forEach(function (n) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'square'; o.frequency.value = n[0]; g.gain.value = 0.035;
        o.connect(g); g.connect(audio.destination); o.start(t);
        g.gain.setTargetAtTime(0, t + n[1] * 0.7, 0.02); o.stop(t + n[1] + 0.06); t += n[1];
      });
    } catch (e) { }
  }
  SE.on('sfx', sfx);

  /* ---------------- toast ---------------- */
  function toast(msg, kind) {
    var box = $('toasts'), kids = box.children;
    var inModal = !$('modalWrap').classList.contains('hidden');       // keep toasts off open dialogs
    box.style.top = inModal ? '112px' : 'auto'; box.style.bottom = inModal ? 'auto' : '150px';
    for (var i = 0; i < kids.length; i++) if (kids[i].textContent === msg) kids[i].remove();   // no duplicates
    while (box.children.length >= 3) box.firstChild.remove();                                  // max 3 at once
    var d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = msg;
    box.appendChild(d); setTimeout(function () { d.remove(); }, 2700);
    if (kind === 'bad') sfx('error');
  }
  UI.toast = toast;
  SE.on('toast', function (t) { toast(t.msg, t.kind); });
  function fail(msg) { if (msg) { toast(msg, 'bad'); return true; } return false; }

  /* ---------------- modal ---------------- */
  function modal(html, lock) {
    $('modal').innerHTML = html; $('modalWrap').classList.remove('hidden'); modalLock = !!lock;
    $('modal').scrollTop = 0;
  }
  var elevOpenReset = function () {};
  function closeModal() { elevOpenReset(); $('modalWrap').classList.add('hidden'); $('modal').innerHTML = ''; }
  $('modalWrap').addEventListener('click', function (e) { if (e.target === $('modalWrap') && !modalLock) closeModal(); });

  function costBtn(cost, act, attrs, cls, label) {
    return '<button class="gbtn ' + (cls || '') + '" data-act="' + act + '" data-cost="' + cost + '" ' + (attrs || '') + '>' + (label ? label + ' ' : '') + ic('coin', 2) + fmt(cost) + '</button>';
  }

  /* ---------------- sheets ---------------- */
  var NAV_TITLES = { build: 'Build', rooms: 'Rooms', hq: 'HQ', upgrades: 'Upgrades' };
  function setSheet(name) {
    if (sheetName === name) { closeSheet(); return; }
    cancelPlacing();
    sheetName = name; $('sheet').classList.remove('hidden');
    $('sheetTitle').textContent = NAV_TITLES[name];
    renderSheet(true); markNav();
  }
  function closeSheet() { sheetName = null; pendingSlot = null; $('sheet').classList.add('hidden'); markNav(); }
  function markNav() {
    document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.nav === sheetName); });
  }
  function renderTabs() {
    var el = $('sheetTabs'), h = '';
    if (sheetName === 'build') {
      var icons = { all: 'grid', supply: 'bolt', home: 'house', office: 'case', food: 'burger', fun: 'plant', city: 'plant' };
      SE.CATS.forEach(function (c) { h += '<button data-tab="' + c.id + '" class="' + (tabs.build === c.id ? 'on' : '') + '">' + ic(icons[c.id], 3) + c.name + '</button>'; });
    } else if (sheetName === 'hq') {
      [['missions', 'MISSIONS', 'star'], ['staff', 'STAFF', 'people'], ['trophies', 'TROPHIES', 'gem']].forEach(function (t) {
        h += '<button data-tab="' + t[0] + '" class="' + (tabs.hq === t[0] ? 'on' : '') + '">' + ic(t[2], 3) + t[1] + '</button>';
      });
    }
    el.innerHTML = h; el.style.display = h ? 'flex' : 'none';
  }
  function renderSheet(reset) {
    if (!sheetName) return;
    var body = $('sheetBody'), sc = body.scrollTop;
    renderTabs();
    var h = '';
    if (sheetName === 'build') h = renderBuild();
    else if (sheetName === 'rooms') h = renderRooms();
    else if (sheetName === 'hq') h = renderHQ();
    else if (sheetName === 'upgrades') h = renderUpgrades();
    body.innerHTML = h;
    body.scrollTop = reset ? 0 : sc;
    liveRefresh();
  }
  UI.renderSheet = renderSheet;

  /* ----- Build ----- */
  function statLine(T) {
    var p = [];
    if (T.res) p.push('<span class="p">' + ic('people', 1) + SE.lv(T.res, 1, .25) + '</span>');
    if (T.jobs) p.push('<span class="p">' + ic('case', 1) + T.jobs + '</span>');
    if (T.income) p.push('<span class="g">' + ic('coin', 1) + '+' + fmt(T.income) + '/min</span>');
    if (T.food) p.push('<span class="y">food +' + T.food + '</span>');
    if (T.seats && !T.food) p.push('<span class="y">seats ' + T.seats + '</span>');
    if (T.supP) p.push('<span class="y">' + ic('bolt', 1) + '+' + T.supP + ' power</span>');
    if (T.supW) p.push('<span class="b">' + ic('drop', 1) + '+' + T.supW + ' water</span>');
    return p.join('');
  }
  function useLine(T) {
    if (!T.pw && !T.wt) return '<span class="y">needs no utilities</span>';
    return '<span class="y">' + ic('bolt', 1) + T.pw + '</span><span class="b">' + ic('drop', 1) + T.wt + '</span>';
  }
  var NOTES = {
    apartment: 'Residents pay rent', family: 'Big family, big rent', hotel: 'Guests love a view', office: 'Workers need homes nearby',
    cafe: 'Feeds your people', fastfood: 'Quick bites, quick coins', restaurant: 'Fine dining feeds many', gym: 'Keeps residents fit',
    arcade: 'The tower\'s top earner', generator: 'Powers your rooms', solar: 'Big clean power', watertank: 'Water for everyone', waterplant: 'Big water supply'
  };
  /* ----- City (land plots, park, shops) ----- */
  var CITY_IC = { park: 'plant', shops: 'burger' };
  function plotStatus(id) {
    var C = SE.city, d = SE.PLOTS[id], k = C.kind(id), p = C.get(id);
    if (!C.owned(id)) return S().level < d.unlock ? 'Unlocks at level ' + d.unlock : 'Land for sale: ' + fmt(d.land);
    if (C.building(id)) return 'Under construction...';
    if (!(p.lv > 0)) return 'Empty land - build a ' + k.name;
    return k.name + ' \u00b7 Lv ' + p.lv + (id === 'R1' && p.closed ? ' \u00b7 CLOSED' : '');
  }
  function renderCity() {
    var h = '<div class="sect">Expand your city sideways. Drag the world left and right, or tap the arrows at the edges.</div>';
    SE.PLOT_ORDER.forEach(function (id) {
      var d = SE.PLOTS[id], k = SE.city.kind(id), ok = S().level >= d.unlock || SE.city.owned(id);
      h += '<div class="row-card"><div class="ico">' + ic(CITY_IC[d.kind], 3) + '</div><div class="txt"><b>' + d.name + ' \u00b7 ' + k.name + '</b><small>' + plotStatus(id) + '</small></div>' +
        (ok ? '<button class="gbtn small" data-act="goPlot" data-id="' + id + '">GO</button>' : '<button class="gbtn off">LV ' + d.unlock + '</button>') + '</div>';
    });
    h += '<div class="sect">UNDERGROUND - dig down, one level at a time. Scroll down below the street, or use the T / G / B1-B5 strip.</div>';
    SE.UG_ORDER.forEach(function (id) {
      var k = SE.UG[id], st = SE.ug.state(id), ok = st !== 'locked' && st !== 'wait';
      h += '<div class="row-card"><div class="ico">' + ic(k.icon, 3) + '</div><div class="txt"><b>B' + k.n + ' \u00b7 ' + k.name + '</b><small>' + ugStatus(id) + '</small></div>' +
        (ok ? '<button class="gbtn small" data-act="goUG" data-id="' + id + '">GO</button>' : '<button class="gbtn off">' + (st === 'locked' ? 'LV ' + k.unlock : 'DIG B' + (k.n - 1)) + '</button>') + '</div>';
    });
    return h;
  }
  function ugStatus(id) {
    var k = SE.UG[id], st = SE.ug.state(id), p = SE.ug.get(id);
    if (st === 'locked') return 'Unlocks at level ' + k.unlock;
    if (st === 'wait') return 'Dig ' + SE.UG[SE.ug.prevId(id)].short + ' first';
    if (st === 'dig') return 'Ready to dig: ' + fmt(k.dig);
    if (st === 'dug') return 'Dug - fit it out: ' + fmt(k.cost);
    if (st === 'building') return 'Under construction...';
    return 'Lv ' + p.lv + (p.closed ? ' \u00b7 CLOSED' : '');
  }
  var ugOpen = null;
  function ugModal(id) {
    var k = SE.UG[id], U = SE.ug, st = U.state(id), p = U.get(id), C = G.C(), h = '<h2>B' + k.n + ' \u00b7 ' + k.name + '</h2>', rows = '';
    ugOpen = id;
    if (st === 'locked') {
      h += '<p>This level unlocks at <b>player level ' + k.unlock + '</b>. You are level ' + S().level + '.</p><p style="font-size:12px">' + k.desc + '</p><div class="btns"><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else if (st === 'wait') {
      h += '<p>Dig <b>' + SE.UG[U.prevId(id)].name + '</b> first. Levels are dug from the top down.</p><div class="btns"><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else if (st === 'dig') {
      h += '<p>Excavate this level under your tower.</p><p style="font-size:12px">' + k.desc + '</p><div class="btns">' + costBtn(k.dig, 'digUG', 'data-id="' + id + '"', '', 'DIG') + '<button class="gbtn blue small" data-act="closeModal">Not now</button></div>';
    } else if (st === 'dug') {
      h += '<p style="font-size:12px">' + k.desc + '</p>';
      rows += '<span>Build time</span><span>' + SE.fmtTime(G.buildMs(k.time) / 1000) + '</span>';
      if (k.income > 0) rows += '<span>Income at Lv 1</span><span>+' + fmt(U.incomeAt(id, 1)) + '/min</span>';
      rows += '<span>Upkeep</span><span>from ' + fmt(k.minUp) + '/min</span>';
      h += '<div class="kv">' + rows + '</div><div class="btns">' + costBtn(k.cost, 'buildUG', 'data-id="' + id + '"', '', 'BUILD') + '<button class="gbtn blue small" data-act="closeModal">Not now</button></div>';
    } else if (st === 'building') {
      h += '<p>Fitting out the ' + k.short.toLowerCase() + '... <b data-end="' + p.end + '"></b></p><div class="btns"><button class="gbtn orange" data-act="skipUG" data-id="' + id + '" data-gem="' + G.gemSkipCost(p.end) + '">Finish now ' + ic('gem', 2) + G.gemSkipCost(p.end) + '</button><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else {
      h = '<h2>B' + k.n + ' \u00b7 ' + k.name + ' \u00b7 Lv ' + p.lv + '</h2>';
      rows += '<span>Status</span><span style="color:' + (p.closed ? '#ff8f8f' : '#6dff8f') + '">' + (p.closed ? 'CLOSED - no coins for upkeep' : 'Open') + '</span>';
      if (k.income > 0) rows += '<span>Income</span><span>+' + fmt((C.ugInc && C.ugInc[id]) || 0) + '/min</span>';
      rows += '<span>Upkeep</span><span>-' + fmt((C.ugUpkeep && C.ugUpkeep[id]) || 0) + '/min</span>';
      var nx = Math.min(k.max, p.lv + 1);
      if (id === 'B1') rows += '<span>Parking bays</span><span>' + U.bays(p.lv) + (p.lv < k.max ? ' \u2192 ' + U.bays(nx) : '') + '</span>';
      if (id === 'B2') rows += '<span>Offline cap</span><span>+' + p.lv + 'h</span><span>Offline rate</span><span>+' + (p.lv * 2) + '%</span>';
      if (id === 'B3') rows += '<span>Shops open</span><span>' + U.shopsOpen(p.lv) + '/3</span>';
      if (id === 'B4') rows += '<span>Power</span><span>+' + k.supP * p.lv + '</span><span>Water</span><span>+' + k.supW * p.lv + '</span><span>Upkeep cut (others)</span><span>-' + Math.round(k.cut * p.lv * 100) + '%</span>';
      if (id === 'B5') rows += '<span>Tickets sold</span><span>' + fmt(U.passengers(p.lv, (C.ugInc && C.ugInc.B5) || 0)) + '/min</span><span>Train cars</span><span>' + U.trainCars(p.lv) + '</span><span>Shop Row + Mall</span><span>+' + Math.round(k.link * p.lv * 100) + '%</span>';
      if (k.income > 0) rows += '<span>Next level</span><span>' + (p.lv < k.max ? '+' + fmt(U.incomeAt(id, p.lv + 1) - U.incomeAt(id, p.lv)) + '/min' : 'MAX') + '</span>';
      h += '<div class="kv">' + rows + '</div><div class="btns">';
      h += p.lv < k.max ? costBtn(U.upCost(id), 'upUG', 'data-id="' + id + '"', '', 'UPGRADE') : '<button class="gbtn off">MAX LEVEL</button>';
      h += '<button class="gbtn blue small" data-act="closeModal">Close</button></div>';
    }
    modal(h); liveRefresh();
  }
  SE.on('tapUG', function (e) {
    ghostUntil = Date.now() + 300;
    if (placing) return;
    if (sheetName) closeSheet();
    ugModal(e.id);
  });

  /* ----- Elevators (Phase 3) ----- */
  function elevCard() {
    var E = SE.elev, e = E.get(), X = SE.ELEV, C = G.C(), ce = C.elev || {}, nx = E.nextCar(), h = '';
    h += '<div class="kv"><span>Elevators</span><span>' + e.cars + ' / ' + X.maxCars + (e.closed ? ' \u00b7 STOPPED' : '') + '</span>' +
      '<span>Speed</span><span>Lv ' + e.spd + '/' + X.maxUp + ' \u00b7 ' + E.tripSec().toFixed(1) + 's trip</span>' +
      '<span>Capacity</span><span>Lv ' + e.cap + '/' + X.maxUp + ' \u00b7 ' + E.capacity() + ' riders</span>';
    if (e.cars > 0) {
      var pc = Math.round((ce.eff || 0) * 100);
      h += '<span>Service</span><span>' + pc + '% (' + Math.round(ce.capacity || 0) + ' of ' + Math.round(ce.demand || 0) + ' riders/min)</span>' +
        '<span>Bonus</span><span>+' + fmt(ce.bonus || 0) + '/min (floor 4+)</span><span>Upkeep</span><span>-' + fmt(ce.upkeep || 0) + '/min</span>';
    }
    h += '</div><div class="btns">';
    if (nx) h += S().level < nx.unlock ? '<button class="gbtn off" data-act="locked" data-lv="' + nx.unlock + '">' + ic('lock', 2) + 'Car ' + (e.cars + 1) + ' \u00b7 Lv ' + nx.unlock + '</button>' : costBtn(nx.cost, 'buyElev', '', '', e.cars ? 'ADD CAR' : 'INSTALL');
    if (e.cars > 0) {
      h += e.spd < X.maxUp ? costBtn(E.upCostOf('spd'), 'upElev', 'data-k="spd"', 'small', 'SPEED') : '<button class="gbtn small off">SPEED MAX</button>';
      h += e.cap < X.maxUp ? costBtn(E.upCostOf('cap'), 'upElev', 'data-k="cap"', 'small', 'SIZE') : '<button class="gbtn small off">SIZE MAX</button>';
    }
    return h + '<button class="gbtn blue small" data-act="closeModal">Close</button></div>';
  }
  var elevOpen = false; elevOpenReset = function () { elevOpen = false; };
  function elevModal() { elevOpen = true; modal('<h2>Elevators</h2><p style="font-size:12px">Each car serves its own zone of floors. Good service gives up to +12% income on floors 4 and above.</p>' + elevCard()); liveRefresh(); }
  SE.on('tapElev', function () { ghostUntil = Date.now() + 300; if (placing) return; if (sheetName) closeSheet(); elevModal(); });
  SE.on('elev', function () { if (elevOpen && !$('modalWrap').classList.contains('hidden')) elevModal(); if (sheetName === 'upgrades') renderSheet(); });
  SE.on('ug', function () { if (sheetName === 'build' && tabs.build === 'city') renderSheet(); });
  function plotModal(id) {
    var C = SE.city, d = SE.PLOTS[id], k = C.kind(id), p = C.get(id), st = S(), h = '<h2>' + d.name + '</h2>', rows = '';
    if (!C.owned(id)) {
      if (st.level < d.unlock) {
        h += '<p>This land becomes available at <b>level ' + d.unlock + '</b>. You are level ' + st.level + '.</p><p style="font-size:12px">Planned use: ' + k.name + '</p><div class="btns"><button class="gbtn blue" data-act="closeModal">OK</button></div>';
      } else {
        h += '<p>Buy this empty lot to build a <b>' + k.name + '</b> next to your tower.</p><p style="font-size:12px">' + k.desc + '</p><div class="btns">' + costBtn(d.land, 'buyLand', 'data-id="' + id + '"', '', 'BUY LAND') + '<button class="gbtn blue small" data-act="closeModal">Not now</button></div>';
      }
    } else if (C.building(id)) {
      h += '<p>Building the ' + k.name + '... <b data-end="' + p.end + '"></b></p><div class="btns"><button class="gbtn orange" data-act="skipPlot" data-id="' + id + '" data-gem="' + G.gemSkipCost(p.end) + '">Finish now ' + ic('gem', 2) + G.gemSkipCost(p.end) + '</button><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else if (!(p.lv > 0)) {
      h += '<h3>' + k.name + '</h3><p style="font-size:12px">' + k.desc + '</p>';
      rows += '<span>Build time</span><span>' + SE.fmtTime(G.buildMs(k.time) / 1000) + '</span>';
      if (d.kind === 'park') rows += '<span>Level 1 effect</span><span>+' + Math.round(k.home * 100) + '% home rent</span><span>Upkeep</span><span>from ' + fmt(k.minUpkeep) + '/min</span>';
      else rows += '<span>Income at Lv 1</span><span>+' + fmt(C.shopIncome(1)) + '/min</span>';
      h += '<div class="kv">' + rows + '</div><div class="btns">' + costBtn(k.cost, 'buildPlot', 'data-id="' + id + '"', '', 'BUILD') + '<button class="gbtn blue small" data-act="closeModal">Not now</button></div>';
    } else {
      var CC = G.C();
      h = '<h2>' + k.name + ' \u00b7 Lv ' + p.lv + '</h2>';
      if (d.kind === 'park') {
        var b = C.parkBonus(p.lv), nb = C.parkBonus(Math.min(k.max, p.lv + 1));
        rows += '<span>Status</span><span style="color:' + (p.closed ? '#ff8f8f' : '#6dff8f') + '">' + (p.closed ? 'CLOSED - no coins for upkeep' : 'Open') + '</span>';
        rows += '<span>Home rent</span><span>+' + Math.round(b.home * 100) + '%</span>';
        rows += '<span>Happiness</span><span>+' + Math.round(b.sat * 100) + '%</span>';
        rows += '<span>Upkeep</span><span>-' + fmt(CC.parkUpkeep) + '/min</span>';
        rows += '<span>Visitors</span><span>' + C.visitors(p.lv) + '</span>';
        h += '<p style="font-size:12px">A happy city pays more rent and spends more in shops, cafes and fun rooms.</p>';
      } else {
        rows += '<span>Income</span><span>+' + fmt(p.inc || 0) + '/min</span>';
        rows += '<span>Next level</span><span>' + (p.lv < k.max ? '+' + fmt(C.shopIncome(p.lv + 1) - C.shopIncome(p.lv)) + '/min' : 'MAX') + '</span>';
        h += '<p style="font-size:12px">Shoppers spend more when your residents and workers are happy.</p>';
      }
      h += '<div class="kv">' + rows + '</div><div class="btns">';
      h += p.lv < k.max ? costBtn(C.upCost(id), 'upPlot', 'data-id="' + id + '"', '', 'UPGRADE') : '<button class="gbtn off">MAX LEVEL</button>';
      h += '<button class="gbtn blue small" data-act="closeModal">Close</button></div>';
    }
    modal(h); liveRefresh();
    plotOpen = id;
  }
  var plotOpen = null;
  SE.on('tapPlot', function (e) {
    ghostUntil = Date.now() + 300;
    if (placing) return;
    if (sheetName) closeSheet();
    plotModal(e.id);
  });
  SE.on('city', function (e) { if (sheetName === 'build' && tabs.build === 'city') renderSheet(); });

  function renderBuild() {
    if (tabs.build === 'city') return renderCity();
    var st = S(), h = '';
    if (pendingSlot) h += '<div class="sect" style="color:#6dff8f">Building on floor ' + (pendingSlot.fi + 1) + ', slot ' + (pendingSlot.si + 1) + ' - pick a room</div>';
    if (tabs.build === 'all' || tabs.build === 'home') {
      var fc = G.floorCost(), full = st.floors.length >= SE.MAXFLOORS;
      h += '<div class="row-card"><div class="ico">' + ic('hammer', 3) + '</div><div class="txt"><b>New Floor #' + (st.floors.length + 1) + '</b><small>3 more room slots \u00b7 ' + SE.fmtTime(G.buildMs(G.floorSecs()) / 1000) + ' \u00b7 ' + st.floors.length + '/' + SE.MAXFLOORS + ' floors</small></div>' +
        (full ? '<button class="gbtn off">MAX</button>' : costBtn(fc, 'floor')) + '</div>';
    }
    h += '<div class="grid2">';
    SE.TYPE_ORDER.forEach(function (id) {
      var T = SE.TYPES[id];
      if (tabs.build !== 'all' && T.cat !== tabs.build) return;
      var locked = st.level < T.unlock, own = G.owned(id), cost = G.roomCost(id);
      h += '<div class="card ' + (locked ? 'locked' : '') + '">' +
        '<span class="time">' + ic('clock', 1) + ' ' + SE.fmtTime(G.buildMs(T.time) / 1000) + '</span>' +
        (own ? '<span class="count">' + own + '</span>' : '') +
        (locked ? '<div class="lockic">' + ic('lock', 3) + 'Level ' + T.unlock + '</div>' : '') +
        '<div class="thumb"><img src="' + art.thumb(id) + '" alt=""></div>' +
        '<h3>' + T.name + '</h3><div class="stat">' + statLine(T) + '</div><div class="stat">' + useLine(T) + '</div>' +
        '<div class="note">' + (NOTES[id] || '') + '</div>' +
        (locked ? '<button class="gbtn off" data-act="locked" data-lv="' + T.unlock + '">' + ic('lock', 2) + 'Lv ' + T.unlock + '</button>' : costBtn(cost, 'pick', 'data-t="' + id + '"')) + '</div>';
    });
    return h + '</div>';
  }

  /* ----- Rooms ----- */
  function roomIco(r) { return '<div class="ico"><img class="big" src="' + art.thumb(r.t) + '" alt=""></div>'; }
  function renderRooms() {
    var C = G.C(), st = S(), h = '', bad = C.list.filter(function (r) { return r.status === 'off'; });
    if (bad.length) {
      h += '<div class="sect" style="color:#ff8f8f">NEEDS ATTENTION (' + bad.length + ')</div>';
      bad.forEach(function (r) {
        var why = r.reason === 'power' ? 'No power - build a Diesel Generator' : r.reason === 'water' ? 'No water - build a Water Tank' : 'No power or water';
        h += '<div class="row-card warn">' + roomIco(r) + '<div class="txt"><b>' + SE.TYPES[r.t].name + ' \u00b7 Floor ' + (r.fi + 1) + '</b><small>' + why + '</small></div><button class="gbtn small blue" data-act="goroom" data-fi="' + r.fi + '" data-si="' + r.si + '">VIEW</button></div>';
      });
    }
    h += '<div class="sect">ALL ROOMS (' + C.list.length + ')</div>';
    if (!C.list.length) h += '<div class="empty">No rooms yet. Tap BUILD!</div>';
    C.list.slice().sort(function (a, b) { return b.fi - a.fi || a.si - b.si; }).forEach(function (r) {
      var T = SE.TYPES[r.t], sub;
      if (r.end > 0) sub = 'Building... <span data-end="' + r.end + '"></span>';
      else if (r.status === 'off') sub = '<span style="color:#ff8f8f">Not working</span>';
      else if (T.cat === 'supply') sub = T.supP ? 'Power +' + SE.lv(T.supP, r.lv, .3) : 'Water +' + SE.lv(T.supW, r.lv, .3);
      else sub = '+' + fmt(r.inc) + '/min';
      h += '<div class="row-card">' + roomIco(r) + '<div class="txt"><b>' + T.name + ' \u00b7 Lv ' + r.lv + '</b><small>Floor ' + (r.fi + 1) + ' \u00b7 ' + sub + '</small></div><button class="gbtn small blue" data-act="goroom" data-fi="' + r.fi + '" data-si="' + r.si + '">VIEW</button></div>';
    });
    return h;
  }

  /* ----- HQ ----- */
  function renderHQ() {
    var st = S(), h = '', t = tabs.hq;
    if (t === 'missions') {
      var si = G.stageInfo();
      h += '<div class="sect">STAGE ' + (si.i + 1) + '</div>';
      h += '<div class="row-card"><div class="ico">' + ic('star', 3) + '</div><div class="txt"><b>' + si.text + '</b><small>' + si.cur + ' / ' + si.goal + ' \u00b7 reward +' + si.gems + ' gems (auto)</small><div class="bar"><i style="width:' + (si.cur / si.goal * 100) + '%"></i></div></div></div>';
      h += '<div class="sect">DAILY MISSIONS</div>';
      G.dailyList().forEach(function (l, i) {
        var done = l.cur >= l.goal, got = st.daily.claimed[i];
        h += '<div class="row-card"><div class="ico">' + ic(done ? 'check' : 'clock', 3) + '</div><div class="txt"><b>' + l.text + '</b><small>' + fmt(l.cur) + ' / ' + fmt(l.goal) + '</small><div class="bar"><i style="width:' + Math.min(100, l.cur / l.goal * 100) + '%"></i></div></div>' +
          (got ? '<button class="gbtn small off">DONE</button>' : '<button class="gbtn small ' + (done ? '' : 'off') + '" data-act="claimDaily" data-i="' + i + '">' + ic('gem', 2) + '+' + l.gems + '</button>') + '</div>';
      });
    } else if (t === 'staff') {
      h += '<div class="sect">CONSTRUCTION CREW</div>';
      h += '<div class="row-card"><div class="ico">' + ic('hat', 3) + '</div><div class="txt"><b>Builders: ' + st.builders + ' / 6</b><small>Each builder works on one project at a time (' + G.busy() + ' busy)</small></div>' +
        (st.builders >= 6 ? '<button class="gbtn small off">MAX</button>' : '<button class="gbtn small" data-act="buyBuilder" data-gem="' + G.builderCost() + '">' + ic('gem', 2) + G.builderCost() + '</button>') + '</div>';
      h += '<div class="sect">ACCOUNTANT</div>';
      h += '<div class="row-card"><div class="ico">' + ic('case', 3) + '</div><div class="txt"><b>Accountant ' + (st.acct ? '(hired)' : '') + '</b><small>Tower works up to 8h while you are away (instead of 3h)</small></div>' +
        (st.acct ? '<button class="gbtn small off">HIRED</button>' : '<button class="gbtn small" data-act="hireAcct" data-gem="10">' + ic('gem', 2) + '10</button>') + '</div>';
      h += '<div class="sect">MANAGERS</div>';
      Object.keys(SE.MGR).forEach(function (k) {
        var m = SE.MGR[k];
        h += '<div class="row-card"><div class="ico">' + ic('people', 3) + '</div><div class="txt"><b>' + m.name + '</b><small>' + m.desc + '</small></div>' +
          (st.mgr[k] ? '<button class="gbtn small off">HIRED</button>' : costBtn(m.cost, 'hireMgr', 'data-k="' + k + '"', 'small')) + '</div>';
      });
    } else {
      SE.ACHIEVEMENTS.forEach(function (a) {
        var tier = G.achTier(a), done = tier >= a.goals.length, goal = a.goals[Math.min(tier, a.goals.length - 1)], cur = G.statVal(a.stat), can = !done && cur >= goal;
        h += '<div class="row-card"><div class="ico">' + ic('gem', 3) + '</div><div class="txt"><b>' + a.name + ' ' + (done ? '(complete)' : 'Tier ' + (tier + 1)) + '</b><small>' + fmt(Math.min(cur, goal)) + ' / ' + fmt(goal) + ' ' + a.unit + '</small><div class="bar"><i style="width:' + Math.min(100, cur / goal * 100) + '%"></i></div></div>' +
          (done ? '<button class="gbtn small off">DONE</button>' : '<button class="gbtn small ' + (can ? '' : 'off') + '" data-act="claimAch" data-id="' + a.id + '">' + ic('gem', 2) + '+' + a.gems[tier] + '</button>') + '</div>';
      });
    }
    return h;
  }

  /* ----- Upgrades ----- */
  function renderUpgrades() {
    var st = S(), h = '<div class="sect">CITY UPGRADES</div>';
    SE.UPGRADES.forEach(function (u) {
      var l = st.upg[u.id] || 0, maxed = l >= u.max;
      h += '<div class="row-card"><div class="ico">' + ic(u.icon, 3) + '</div><div class="txt"><b>' + u.name + ' \u00b7 Lv ' + l + '/' + u.max + '</b><small>' + u.desc(l) + '</small></div>' +
        (maxed ? '<button class="gbtn small off">MAX</button>' : costBtn(G.upgCost(u.id), 'buyUpg', 'data-id="' + u.id + '"', 'small')) + '</div>';
    });
    if (SE.elev) { var ee = SE.elev, nx = ee.nextCar(), ec = ee.get(); h += '<div class="sect">ELEVATORS</div><div class="row-card"><div class="ico">' + ic('elev', 3) + '</div><div class="txt"><b>Elevators \u00b7 ' + ec.cars + '/' + SE.ELEV.maxCars + '</b><small>' + (ec.cars ? 'Speed Lv ' + ec.spd + ', size Lv ' + ec.cap + ' - tap the shaft in the tower' : 'Unlocks at level ' + SE.ELEV.cars[0].unlock + ': +12% income on floors 4+') + '</small></div><button class="gbtn small blue" data-act="openElev">OPEN</button></div>'; }
    h += '<div class="sect">TIP</div><div class="empty" style="padding-top:6px">Tap any room in the tower to upgrade it. Every level adds +60% income!</div>';
    return h;
  }

  /* ---------------- live refresh (button states, timers) ---------------- */
  function liveRefresh() {
    var st = S(); if (!st) return;
    document.querySelectorAll('[data-cost]').forEach(function (b) { b.classList.toggle('off', st.coins < +b.dataset.cost); });
    document.querySelectorAll('[data-gem]').forEach(function (b) { b.classList.toggle('off', st.gems < +b.dataset.gem); });
    document.querySelectorAll('[data-end]').forEach(function (e) { e.textContent = SE.fmtTime((+e.dataset.end - Date.now()) / 1000); });
  }

  /* ---------------- placement mode ---------------- */
  function startPlacing(t, slot) {
    var T = SE.TYPES[t];
    placing = t; V.highlightEmpty = true; closeSheet();
    $('placeBar').classList.remove('hidden');
    $('placeTxt').textContent = 'Tap a green slot to build ' + T.name;
    var e = slot || V.firstEmpty(); if (e) V.focusFloor(e.fi);
  }
  function cancelPlacing() { placing = null; V.highlightEmpty = false; $('placeBar').classList.add('hidden'); }
  $('placeCancel').addEventListener('click', cancelPlacing);

  function doPlace(fi, si, t) {
    var err = G.placeRoom(fi, si, t);
    if (fail(err)) return false;
    V.popup('-' + fmt(G.roomCost(t) / 1.15), fi, si, '#ff8f8f');
    toast(SE.TYPES[t].name + ' under construction!', 'good');
    return true;
  }
  function pick(t) {
    var T = SE.TYPES[t], st = S();
    if (st.level < T.unlock) return fail('Unlocks at level ' + T.unlock + '.');
    if (st.coins < G.roomCost(t)) return fail('Not enough coins.');
    if (!G.freeBuilder()) return fail('All builders are busy - wait, or hire more in HQ.');
    if (pendingSlot && !st.floors[pendingSlot.fi].slots[pendingSlot.si] && st.floors[pendingSlot.fi].end <= 0) {
      var ps = pendingSlot; pendingSlot = null;
      if (doPlace(ps.fi, ps.si, t)) { closeSheet(); V.focusFloor(ps.fi); }
      return;
    }
    pendingSlot = null;
    var e = V.firstEmpty();
    if (!e) return fail('No free slot! Build a new floor first.');
    startPlacing(t, e);
  }

  /* ---------------- room / floor modals ---------------- */
  function roomModal(fi, si) {
    var st = S(), r = st.floors[fi].slots[si]; if (!r) return;
    V.selected = { fi: fi, si: si };
    var T = SE.TYPES[r.t], C = G.C();
    var cv = document.createElement('canvas'); cv.width = 56; cv.height = 44;
    var h = '<h2>' + T.name + ' \u00b7 Lv ' + r.lv + '</h2><div class="mthumb"><img src="' + art.thumb(r.t) + '" style="width:100%;display:block" alt=""></div>';
    if (r.end > 0) {
      h += '<p>Under construction... <b data-end="' + r.end + '"></b></p><div class="btns">' +
        '<button class="gbtn orange" data-act="skipRoom" data-fi="' + fi + '" data-si="' + si + '" data-gem="' + G.gemSkipCost(r.end) + '">Finish now ' + ic('gem', 2) + G.gemSkipCost(r.end) + '</button>' +
        '<button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else {
      var rows = '';
      if (T.income) rows += '<span>Income</span><span>+' + fmt(r.inc) + '/min</span>';
      if (T.res) rows += '<span>Residents</span><span>' + SE.lv(T.res, r.lv, .25) + '</span>';
      if (T.jobs) rows += '<span>Jobs</span><span>' + SE.lv(T.jobs, r.lv, .25) + '</span>';
      if (T.food) rows += '<span>Food supply</span><span>' + SE.lv(T.food, r.lv, .25) + '</span>';
      if (T.seats) rows += '<span>Seats</span><span>' + SE.lv(T.seats, r.lv, .25) + '</span>';
      if (T.supP) rows += '<span>Power output</span><span>+' + SE.lv(T.supP, r.lv, .3) + '</span>';
      if (T.supW) rows += '<span>Water output</span><span>+' + SE.lv(T.supW, r.lv, .3) + '</span>';
      if (r.dp || r.dw) rows += '<span>Power / water use</span><span>' + r.dp + ' / ' + r.dw + '</span>';
      rows += '<span>Status</span><span style="color:' + (r.status === 'ok' ? '#6dff8f' : '#ff8f8f') + '">' + (r.status === 'ok' ? 'Working' : r.reason === 'power' ? 'No power!' : r.reason === 'water' ? 'No water!' : 'No power & water!') + '</span>';
      h += '<div class="kv">' + rows + '</div>';
      if (r.status === 'off') h += '<p style="color:#ffb0b0">Build ' + (r.reason === 'water' ? 'a Water Tank' : 'a Diesel Generator') + ' (SUPPLY tab) to get this room working.</p>';
      h += '<div class="btns">';
      if (r.lv < SE.MAXLV) h += costBtn(G.upCost(r), 'upRoom', 'data-fi="' + fi + '" data-si="' + si + '"', '', 'UPGRADE');
      else h += '<button class="gbtn off">MAX LEVEL</button>';
      h += '<button class="gbtn red small" data-act="sellRoom" data-fi="' + fi + '" data-si="' + si + '">Sell (+' + fmt(Math.floor((r.paid || T.cost) * .5)) + ')</button>' +
        '<button class="gbtn blue small" data-act="closeModal">Close</button></div>';
    }
    modal(h); liveRefresh();
  }
  function floorModal(forceBuild) {
    var st = S(), last = st.floors[st.floors.length - 1], cost = G.floorCost();
    var h;
    if (last.end > 0) {
      h = '<h2>Floor ' + st.floors.length + '</h2><p>Under construction... <b data-end="' + last.end + '"></b></p><div class="btns">' +
        '<button class="gbtn orange" data-act="skipFloor" data-gem="' + G.gemSkipCost(last.end) + '">Finish now ' + ic('gem', 2) + G.gemSkipCost(last.end) + '</button><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else if (st.floors.length >= SE.MAXFLOORS) {
      h = '<h2>Maximum height!</h2><p>Your skyscraper has reached the clouds.</p><div class="btns"><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    } else {
      h = '<h2>Build floor ' + (st.floors.length + 1) + '?</h2><p>Adds 3 new room slots on top of your tower.<br>Takes ' + SE.fmtTime(G.buildMs(G.floorSecs()) / 1000) + '.</p><div class="btns">' +
        costBtn(cost, 'floor') + '<button class="gbtn blue small" data-act="closeModal">Not now</button></div>';
    }
    modal(h); liveRefresh();
  }
  function floorBuildingModal(fi) {
    var f = S().floors[fi];
    modal('<h2>Floor ' + (fi + 1) + '</h2><p>Construction in progress... <b data-end="' + f.end + '"></b></p><div class="btns"><button class="gbtn orange" data-act="skipFloorAt" data-fi="' + fi + '" data-gem="' + G.gemSkipCost(f.end) + '">Finish now ' + ic('gem', 2) + G.gemSkipCost(f.end) + '</button><button class="gbtn blue" data-act="closeModal">OK</button></div>');
    liveRefresh();
  }

  /* ---------------- income statement ---------------- */
  function incomeModal() {
    var C = G.C(), st = S(), d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var cap = 3 + (st.acct ? 5 : 0) + SE.ug.extraHours(), rate = 0.10 + 0.05 * (st.upg.offline || 0) + SE.ug.offlineBonus();
    var base = C.total / (C.boost || 1);
    var rows = [['house', SE.MGR.home.label, C.byCat.home, 'residents: ' + C.pop], ['case', SE.MGR.office.label, C.byCat.office, C.jobsFilled + '/' + C.jobs + ' jobs'],
      ['burger', SE.MGR.food.label, C.byCat.food, ''], ['plant', SE.MGR.fun.label, C.byCat.fun, '']];
    if (C.cityInc > 0) rows.push(['grid', 'Shop Row rent', C.cityInc, '']);
    if (C.parkUpkeep > 0) rows.push(['plant', 'City Park upkeep', -C.parkUpkeep, 'paid per minute']);
    SE.UG_ORDER.forEach(function (id) { if (C.ugInc && C.ugInc[id] > 0) rows.push([SE.UG[id].icon, SE.UG[id].short.charAt(0) + SE.UG[id].short.slice(1).toLowerCase() + ' income', C.ugInc[id], '']); });
    if (C.ugInc && C.ugInc.metroShops > 0) rows.push(['train', 'Metro shoppers (Shop Row)', C.ugInc.metroShops, '']);
    if (C.ugUpkeepTotal > 0) rows.push(['bolt', 'Underground upkeep', -C.ugUpkeepTotal, 'paid per minute']);
    var h = '<div class="paper"><h2>INCOME STATEMENT</h2><div class="meta"><span>MY SKYSCRAPER \u00b7 Right now</span><span>' + (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</span></div>';
    rows.forEach(function (r) { h += '<div class="line">' + ic(r[0], 2) + '<span>' + r[1] + '</span><small>' + r[3] + '</small><span class="dots"></span><span>' + (r[2] < 0 ? '-' + fmt(-r[2]) : '+' + fmt(r[2])) + '</span></div>'; });
    h += '<div class="total"><span>TOTAL / MIN</span><b>' + ic('coin', 3) + fmt(C.total) + '</b></div>';
    h += '<div class="away"><div><span>\u23f1 Tower works without you</span><span>up to ' + cap + 'h</span></div><div><small>' + Math.round(rate * 100) + '% of income while you\'re away</small><span>' + ic('coin', 2) + ' ' + fmt(base * cap * 60 * rate) + '</span></div></div>';
    h += '<div class="notes"><b>ACCOUNTANT\'S NOTES</b>';
    if (!C.notes.length) h += '<div class="good">\u2022 Everything looks great, boss!</div>';
    C.notes.forEach(function (n) { h += '<div class="' + (n.bad ? 'bad' : '') + '">\u2022 ' + n.text + '</div>'; });
    h += '</div>';
    h += '<div class="acct"><div class="av">' + (st.acct ? 'HIRED' : 'vacant') + '</div><div style="flex:1"><b>Accountant: ' + (st.acct ? 'on duty' : 'vacancy open') + '</b><br><small style="color:#8a7fa4">' + (st.acct ? '+5h of income while you\'re away' : 'Hire one: +5h of income while you\'re away') + '</small></div>' +
      (st.acct ? '' : '<button class="gbtn small" data-act="hireAcct" data-gem="10">' + ic('gem', 2) + '10</button>') + '</div></div>';
    h += '<div class="boostbar"><span class="tag">CASH-O-MATIC 3000</span><div class="brow"><span><b>x2</b> INCOME FOR 5M</span><button class="gbtn small orange" data-act="boost" data-gem="1">' + ic('gem', 2) + '1</button></div>' +
      (G.boostActive() ? '<small style="color:#ffe18a">Boost active: <b data-end="' + st.boostEnd + '"></b> left (tap again to add 5 min)</small>' : '') + '</div>';
    h += '<div class="btns"><button class="gbtn" data-act="closeModal">OK</button></div>';
    modal(h); liveRefresh();
  }

  /* ---------------- other modals ---------------- */
  function giftModal() {
    var h = '<h2>Daily Gift</h2>';
    if (G.giftReady()) {
      h += '<p>A free present for your hard work!</p><div class="bigcoin">' + ic('gem', 4) + ' +5 gems<br><span style="font-size:20px">+ coins</span></div><div class="btns"><button class="gbtn" data-act="claimGift">CLAIM</button></div>';
    } else {
      h += '<p>Come back tomorrow for another gift.</p><div class="kv"><span>Gems</span><span>' + S().gems + '</span></div><p style="font-size:12px">Earn gems from stages, daily missions, trophies and level-ups. Spend them on builders, an accountant, boosts and instant builds.</p><div class="btns"><button class="gbtn blue" data-act="closeModal">OK</button></div>';
    }
    modal(h);
  }
  function awayModal(a) {
    var h = '<h2>Welcome back!</h2><p>You were away for <b>' + SE.fmtTime(a.away) + '</b>' + (a.capped ? ' (your tower worked for ' + SE.fmtTime(a.eff) + ')' : '') + '.</p>' +
      '<div class="bigcoin">' + ic('coin', 4) + ' +' + fmt(a.amount) + '</div><p style="font-size:12px">Offline earnings are ' + Math.round(a.rate * 100) + '% of your normal income.</p>' +
      '<div class="btns"><button class="gbtn" data-act="closeModal">COLLECT</button><button class="gbtn orange small" data-act="doubleAway" data-amt="' + a.amount + '" data-gem="2">Double it! ' + ic('gem', 2) + '2</button></div>';
    modal(h, true); liveRefresh();
  }
  function menuModal() {
    var st = S();
    modal('<h2>Settings</h2><div class="btns">' +
      '<button class="gbtn blue" data-act="toggleSound">Sound: ' + (st.sound ? 'ON' : 'OFF') + '</button>' +
      '<button class="gbtn" data-act="saveNow">Save now</button>' +
      (SE.analytics && SE.analytics.configured() ? '<button class="gbtn blue" data-act="toggleStats">Anonymous stats: ' + (SE.analytics.enabled() ? 'ON' : 'OFF') + '</button>' : '') +
      '<button class="gbtn red" data-act="resetAsk">Reset game</button>' +
      '<button class="gbtn blue small" data-act="closeModal">Close</button></div>' +
      '<p class="legal">' +
      '<a href="about.html" target="_blank" rel="noopener">About</a> \u00b7 <a href="how-to-play.html" target="_blank" rel="noopener">How to Play</a> \u00b7 ' +
      '<a href="privacy.html" target="_blank" rel="noopener">Privacy</a> \u00b7 <a href="contact.html" target="_blank" rel="noopener">Contact</a></p>' +
      '<p style="font-size:11px;margin-top:10px">Skyline Empire v1.0 \u2014 your progress saves automatically on this device.<br>Tip: use your browser menu \u2192 "Add to Home screen" to install.</p>');
  }
  function confirmReset() {
    modal('<h2>Reset game?</h2><p>This deletes your tower and all progress. This cannot be undone.</p><div class="btns"><button class="gbtn red" data-act="resetDo">YES, RESET</button><button class="gbtn blue" data-act="closeModal">Cancel</button></div>');
  }

  /* ---------------- click router ---------------- */
  var ACTS = {
    closeModal: function () { closeModal(); V.selected = null; },
    locked: function (el) { toast('Reach level ' + el.dataset.lv + ' to unlock this room.', 'bad'); },
    pick: function (el) { pick(el.dataset.t); },
    floor: function () {
      if (fail(G.buildFloor())) return;
      closeModal(); closeSheet(); toast('New floor under construction!', 'good'); V.focusTop(false);
    },
    goroom: function (el) { var fi = +el.dataset.fi, si = +el.dataset.si; closeSheet(); V.focusFloor(fi); roomModal(fi, si); },
    upRoom: function (el) {
      var r = S().floors[+el.dataset.fi].slots[+el.dataset.si];
      if (fail(G.upgradeRoom(r))) return;
      V.popup('LEVEL UP!', r.fi, r.si, '#ffe26a'); roomModal(r.fi, r.si);
    },
    sellRoom: function (el) { var r = S().floors[+el.dataset.fi].slots[+el.dataset.si]; var n = G.sellRoom(r); closeModal(); V.selected = null; toast('Sold for ' + fmt(n) + ' coins'); },
    skipRoom: function (el) { var r = S().floors[+el.dataset.fi].slots[+el.dataset.si]; if (fail(G.skip(r))) return; roomModal(+el.dataset.fi, +el.dataset.si); },
    skipFloor: function () { var s = S(); if (fail(G.skip(s.floors[s.floors.length - 1]))) return; closeModal(); },
    skipFloorAt: function (el) { if (fail(G.skip(S().floors[+el.dataset.fi]))) return; closeModal(); },
    openElev: function () { closeSheet(); elevModal(); },
    buyElev: function () { if (fail(SE.elev.buyCar())) return; },
    upElev: function (el) { if (fail(SE.elev.upgrade(el.dataset.k))) return; },
    buyUpg: function (el) { if (fail(G.buyUpgrade(el.dataset.id))) return; renderSheet(); },
    hireMgr: function (el) { if (fail(G.hireManager(el.dataset.k))) return; toast('Manager hired!', 'good'); renderSheet(); },
    hireAcct: function () { if (fail(G.hireAccountant())) return; toast('Accountant hired!', 'good'); renderSheet(); if (!$('modalWrap').classList.contains('hidden')) incomeModal(); },
    buyBuilder: function () { if (fail(G.buyBuilder())) return; toast('New builder hired!', 'good'); renderSheet(); },
    boost: function () { if (fail(G.boost())) return; toast('x2 income boost!', 'good'); incomeModal(); },
    claimDaily: function (el) { if (!G.claimDaily(+el.dataset.i)) return toast('Not complete yet.', 'bad'); renderSheet(); },
    claimAch: function (el) {
      var a = SE.ACHIEVEMENTS.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (!G.claimAch(a)) return toast('Not complete yet.', 'bad'); renderSheet();
    },
    claimGift: function () { G.claimGift(); toast('Gift claimed!', 'good'); closeModal(); },
    doubleAway: function (el) {
      if (S().gems < 2) return fail('Not enough gems.');
      S().gems -= 2; G.addCoins(+el.dataset.amt); toast('Doubled!', 'good'); closeModal();
    },
    buyLand: function (el) { if (fail(SE.city.buy(el.dataset.id))) return; toast('Land purchased!', 'good'); plotModal(el.dataset.id); },
    buildPlot: function (el) { if (fail(SE.city.build(el.dataset.id))) return; toast('Construction started!', 'good'); plotModal(el.dataset.id); },
    upPlot: function (el) { if (fail(SE.city.upgrade(el.dataset.id))) return; toast('Upgraded!', 'good'); plotModal(el.dataset.id); },
    skipPlot: function (el) { if (fail(SE.city.skip(el.dataset.id))) return; closeModal(); },
    goUG: function (el) { closeSheet(); V.focusUG(el.dataset.id); },
    digUG: function (el) { if (fail(SE.ug.dig(el.dataset.id))) return; toast('Excavation complete!', 'good'); ugModal(el.dataset.id); },
    buildUG: function (el) { if (fail(SE.ug.build(el.dataset.id))) return; toast('Construction started!', 'good'); ugModal(el.dataset.id); },
    upUG: function (el) { if (fail(SE.ug.upgrade(el.dataset.id))) return; toast('Upgraded!', 'good'); ugModal(el.dataset.id); },
    skipUG: function (el) { if (fail(SE.ug.skip(el.dataset.id))) return; closeModal(); },
    goPlot: function (el) { closeSheet(); V.focusPlot(el.dataset.id); },
    toggleStats: function () { SE.analytics.setEnabled(!SE.analytics.enabled()); menuModal(); },
    toggleSound: function () { G.setSound(!S().sound); menuModal(); },
    saveNow: function () { G.save(); toast('Saved!', 'good'); },
    resetAsk: confirmReset,
    resetDo: function () { G.reset(); closeModal(); closeSheet(); cancelPlacing(); V.focusTop(true); toast('New game started!', 'good'); }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el) {
      if (Date.now() < ghostUntil) return;
      if (el.classList.contains('off') && el.dataset.act !== 'locked') {
        if (el.dataset.cost) return fail('Not enough coins.');
        if (el.dataset.gem) return fail('Not enough gems.');
        return;
      }
      sfx('click'); (ACTS[el.dataset.act] || function () { })(el); return;
    }
    var tb = e.target.closest('#sheetTabs button');
    if (tb) { sfx('click'); tabs[sheetName] = tb.dataset.tab; renderSheet(true); }
  });
  $('sheetClose').addEventListener('click', closeSheet);
  document.querySelectorAll('#nav button').forEach(function (b) {
    b.addEventListener('click', function () {
      sfx('click');
      var n = b.dataset.nav;
      if (n === 'income') { closeSheet(); cancelPlacing(); incomeModal(); }
      else setSheet(n);
    });
  });
  $('hudMult').addEventListener('click', function () { sfx('click'); incomeModal(); });
  $('btnGift').addEventListener('click', function () { sfx('click'); giftModal(); });
  $('btnMenu').addEventListener('click', function () { sfx('click'); menuModal(); });

  /* ---------------- tower taps ---------------- */
  var ghostUntil = 0;
  SE.on('tapRoom', function (p) {
    ghostUntil = Date.now() + 300;
    var st = S(), f = st.floors[p.fi], r = f.slots[p.si];
    if (sheetName && sheetName !== 'build') closeSheet();
    if (f.end > 0) { floorBuildingModal(p.fi); return; }
    if (placing) {
      if (r) return toast('That slot is taken - pick a green one.', 'bad');
      if (doPlace(p.fi, p.si, placing)) { cancelPlacing(); }
      return;
    }
    if (!r) { pendingSlot = { fi: p.fi, si: p.si }; sheetName = null; setSheet('build'); toast('Pick a room for this slot', 'good'); return; }
    roomModal(p.fi, p.si);
  });
  SE.on('tapRoof', function () { if (!placing) floorModal(); });
  SE.on('tapLobby', function () { var C = G.C(); toast('Lobby \u00b7 ' + C.pop + ' residents \u00b7 ' + C.jobsFilled + ' workers today'); });
  SE.on('done', function (d) {
    var st = S();
    if (d.ug) { toast(SE.UG[d.ug].name + ' is ready!', 'good'); if (ugOpen === d.ug && !$('modalWrap').classList.contains('hidden')) ugModal(d.ug); return; }
    if (d.city) { toast(SE.city.kind(d.city).name + ' is ready!', 'good'); if (plotOpen === d.city && !$('modalWrap').classList.contains('hidden')) plotModal(d.city); return; }
    if (d.floor) toast('Floor ' + (d.fi + 1) + ' complete! Build rooms on it.', 'good');
    else toast(SE.TYPES[d.t].name + ' is ready!', 'good');
    if (sheetName) renderSheet();
  });

  /* ---------------- HUD ---------------- */
  function setText(id, v) { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } }
  function setCls(id, c, on) { var k = id + c; if (last[k] !== on) { last[k] = on; $(id).classList.toggle(c, on); } }
  UI.hud = function () {
    var st = S(), C = G.C(); if (!st || !C) return;
    setText('lvNum', st.level);
    var xp = Math.floor(st.xp / G.xpNeed(st.level) * 100);
    if (last.xp !== xp) { last.xp = xp; $('hudLevel').querySelector('i').style.setProperty('--xp', xp + '%'); }
    setText('popNum', fmt(C.pop)); setText('coinNum', fmt(st.coins)); setText('gemNum', st.gems);
    setText('builderNum', (st.builders - G.busy()) + '/' + st.builders);
    var np = C.supP - C.needP, nw = C.supW - C.needW;
    setText('powerNum', (np > 0 ? '+' : '') + np); setText('waterNum', (nw > 0 ? '+' : '') + nw);
    setCls('hudPower', 'bad', np < 0); setCls('hudWater', 'bad', nw < 0);
    var boost = G.boostActive();
    setText('hudMult', 'x' + (C.perm * (boost ? 2 : 1)).toFixed(1)); setCls('hudMult', 'on', boost);
    var si = G.stageInfo();
    setText('stageNum', ((si.i % 6) + 1) + '/6'); setText('stageTxt', si.cur + '/' + si.goal); setText('stageGem', '+' + si.gems);
    setText('stageTask', si.text);
    var pct = (si.cur / si.goal * 100) + '%'; if (last.sp !== pct) { last.sp = pct; $('stageFill').style.width = pct; }
    setText('incomeLbl', boost ? 'INCOME x2' : 'INCOME');
    setText('incomeSub', boost ? SE.fmtTime((st.boostEnd - Date.now()) / 1000) : fmt(C.total) + '/min');
    document.querySelector('#nav .center').classList.toggle('boost', boost);
    var rb = $('roomsBadge'); setText('roomsBadge', C.bad); rb.classList.toggle('hidden', C.bad === 0);
    var cc = G.claimableCount(); $('hqBadge').classList.toggle('hidden', cc === 0); setText('hqBadge', cc);
    var aff = SE.UPGRADES.some(function (u) { var l = st.upg[u.id] || 0; return l < u.max && st.coins >= G.upgCost(u.id); });
    $('upgBadge').classList.toggle('hidden', !aff);
    $('giftDot').classList.toggle('on', G.giftReady());
    var wrap = $('modalWrap'); if (!wrap.classList.contains('hidden') || sheetName) liveRefresh();
  };

  UI.init = function () {
    $('icPop').src = art.icon('people', 2); $('icCoin').src = art.icon('coin', 3); $('icGem').src = art.icon('gem', 3);
    $('icPlus').src = art.icon('plus', 3); $('icHat').src = art.icon('hat', 2); $('icBolt').src = art.icon('bolt', 2); $('icDrop').src = art.icon('drop', 2);
    $('icMenu').src = art.icon('menu', 2); $('icStageGem').src = art.icon('gem', 2); $('icClose').src = art.icon('x', 3);
    $('navBuild').src = art.icon('hammer', 3); $('navRooms').src = art.icon('door', 3); $('navIncome').src = art.icon('fwd', 4);
    $('navHq').src = art.icon('case', 3); $('navUpg').src = art.icon('chart', 3);
    var st = document.createElement('img'); st.src = art.icon('star', 5); $('hudLevel').insertBefore(st, $('hudLevel').firstChild);
    UI.hud();
  };
  UI.showAway = awayModal;
  UI.refresh = function () { if (sheetName) renderSheet(); };
  UI.sheetOpen = function () { return !!sheetName; };
  UI.slowTick = function () { if (sheetName === 'rooms' || sheetName === 'build') { /* keep affordability live */ liveRefresh(); } };
})(window.SE);
