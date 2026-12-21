'use strict';
/* Skyline Empire - game logic (economy, building, saving, offline earnings) */
(function (SE) {
  var G = SE.game = {};
  var S = null;   // saved state
  var C = null;   // calculated (not saved)
  var listeners = {};
  SE.on = function (n, f) { (listeners[n] = listeners[n] || []).push(f); };
  SE.emit = function (n, d) { (listeners[n] || []).forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); };

  G.S = function () { return S; };
  G.C = function () { return C; };

  function today() { return new Date().toISOString().slice(0, 10); }
  function room(t) { return { t: t, lv: 1, end: 0, total: 0, paid: 0 }; }

  function newState() {
    var s = {
      v: 1, coins: 900, gems: 20, xp: 0, level: 1, builders: 2,
      floors: [], upg: {}, mgr: {}, acct: false, boostEnd: 0,
      stats: { built: 0, upgrades: 0, earned: 0, floorsBuilt: 0, peakPop: 0 },
      stage: { i: 0, base: { built: 0, upgrades: 0, earned: 0, floorsBuilt: 0 } },
      daily: { date: '', built: 0, upgrades: 0, earned: 0, claimed: [false, false, false], goalEarn: 5000 },
      city: { plots: {} },
      ug: { lv: {} },
      ach: {}, lastSave: Date.now(), lastGift: '', sound: true, startedAt: Date.now()
    };
    for (var i = 0; i < SE.START_FLOORS; i++) s.floors.push({ slots: [null, null, null], end: 0, total: 0 });
    s.floors[0].slots = [room('generator'), room('watertank'), room('apartment')];
    s.floors[1].slots = [room('apartment'), room('cafe'), null];
    return s;
  }

  // Save safety: same key as before (old saves keep working), plus a rolling backup
  // and a stash for unreadable data so a bad save is never silently overwritten.
  function parseSave(raw) {
    if (!raw) return null;
    try { var p = JSON.parse(raw); if (p && p.floors && p.floors.length) return p; } catch (e) { }
    return null;
  }
  var lastBak = 0;
  G.recovered = false;
  G.load = function () {
    var raw = null, p = null;
    try { raw = localStorage.getItem(SE.SAVE_KEY); } catch (e) { }
    S = null;
    p = parseSave(raw);
    if (!p && raw) {
      // main save exists but is unreadable: keep a copy of it, then try the backup
      try { localStorage.setItem(SE.SAVE_KEY + '.corrupt', raw); } catch (e) { }
      try { p = parseSave(localStorage.getItem(SE.SAVE_KEY + '.bak')); } catch (e) { }
      if (p) G.recovered = true;
    }
    if (p) S = Object.assign(newState(), p);
    if (!S) S = newState();
    S.stats = Object.assign({ built: 0, upgrades: 0, earned: 0, floorsBuilt: 0, peakPop: 0 }, S.stats);
    rollDaily();
    calcAll();
    return S;
  };
  G.save = function () {
    if (!S) return;
    S.lastSave = Date.now();
    try {
      var prev = localStorage.getItem(SE.SAVE_KEY);
      localStorage.setItem(SE.SAVE_KEY, JSON.stringify(S));
      if (prev && S.lastSave - lastBak > 60000 && parseSave(prev)) {
        lastBak = S.lastSave;
        localStorage.setItem(SE.SAVE_KEY + '.bak', prev);
      }
    } catch (e) { }
  };
  G.reset = function () {
    try { localStorage.removeItem(SE.SAVE_KEY); localStorage.removeItem(SE.SAVE_KEY + '.bak'); } catch (e) { }
    S = newState(); calcAll(); SE.emit('reset');
  };

  function rollDaily() {
    var d = today();
    if (S.daily.date !== d) {
      S.daily = { date: d, built: 0, upgrades: 0, earned: 0, claimed: [false, false, false], goalEarn: 5000 };
      S.daily.goalEarn = Math.max(5000, Math.round((C ? C.total : 200) * 25 / 100) * 100);
    }
  }

  // ---------- costs ----------
  G.owned = function (t) {
    var n = 0;
    S.floors.forEach(function (f) { f.slots.forEach(function (r) { if (r && r.t === t) n++; }); });
    return n;
  };
  G.roomCost = function (t) { return Math.round(SE.TYPES[t].cost * Math.pow(1.15, G.owned(t))); };
  G.upCost = function (r) { return Math.round(SE.TYPES[r.t].cost * 0.9 * Math.pow(1.9, r.lv - 1)); };
  G.floorCost = function () { return Math.round(1000 * Math.pow(1.6, S.floors.length - SE.START_FLOORS)); };
  G.buildMs = function (secs) { return Math.max(2, secs * (1 - 0.08 * (S.upg.fast || 0))) * 1000; };
  G.floorSecs = function () { return 8 + 4 * S.floors.length; };
  G.busy = function () {
    var n = 0;
    S.floors.forEach(function (f) { if (f.end > 0) n++; f.slots.forEach(function (r) { if (r && r.end > 0) n++; }); });
    return n;
  };
  G.freeBuilder = function () { return S.builders - G.busy() > 0; };
  G.gemSkipCost = function (end) { return Math.max(1, Math.ceil((end - Date.now()) / 1000 / 45)); };
  G.managerCost = function (cat) { return SE.MGR[cat].cost; };
  G.builderCost = function () { return 10 * (S.builders - 1); };

  // ---------- level / xp ----------
  G.xpNeed = function (l) { return Math.round(60 * Math.pow(l, 1.55)); };
  G.gainXp = function (n) { gainXp(n); };
  function gainXp(n) {
    S.xp += n;
    while (S.xp >= G.xpNeed(S.level)) {
      S.xp -= G.xpNeed(S.level); S.level++; S.gems += 2;
      SE.emit('toast', { msg: 'LEVEL UP! You are level ' + S.level + '  +2 gems', kind: 'good' });
      SE.emit('sfx', 'level');
    }
  }

  // ---------- actions ----------
  G.placeRoom = function (fi, si, t) {
    var T = SE.TYPES[t], f = S.floors[fi];
    if (!f || f.end > 0) return 'This floor is still being built.';
    if (f.slots[si]) return 'That slot is taken.';
    if (S.level < T.unlock) return 'Unlocks at level ' + T.unlock + '.';
    var cost = G.roomCost(t);
    if (S.coins < cost) return 'Not enough coins.';
    if (!G.freeBuilder()) return 'All builders are busy.';
    S.coins -= cost;
    var r = room(t); r.paid = cost; r.total = G.buildMs(T.time); r.end = Date.now() + r.total;
    f.slots[si] = r;
    S.stats.built++; S.daily.built++;
    gainXp(8 + Math.round(Math.log(T.cost) * 2));
    calcAll(); SE.emit('placed', { fi: fi, si: si, t: t }); SE.emit('sfx', 'build');
    return '';
  };
  G.buildFloor = function () {
    if (S.floors.length >= SE.MAXFLOORS) return 'Your tower is at maximum height!';
    var cost = G.floorCost();
    if (S.coins < cost) return 'Not enough coins.';
    if (!G.freeBuilder()) return 'All builders are busy.';
    S.coins -= cost;
    var ms = G.buildMs(G.floorSecs());
    S.floors.push({ slots: [null, null, null], end: Date.now() + ms, total: ms });
    S.stats.floorsBuilt++;
    gainXp(20);
    calcAll(); SE.emit('floor', { fi: S.floors.length - 1 }); SE.emit('sfx', 'build');
    return '';
  };
  G.upgradeRoom = function (r) {
    if (r.end > 0) return 'Still under construction.';
    if (r.lv >= SE.MAXLV) return 'Max level.';
    var c = G.upCost(r);
    if (S.coins < c) return 'Not enough coins.';
    S.coins -= c; r.lv++; S.stats.upgrades++; S.daily.upgrades++;
    gainXp(5 + r.lv);
    calcAll(); SE.emit('upgraded', r); SE.emit('sfx', 'upgrade');
    return '';
  };
  G.sellRoom = function (r) {
    var f = S.floors[r.fi]; if (!f) return;
    var refund = Math.floor((r.paid || SE.TYPES[r.t].cost) * 0.5);
    S.coins += refund; f.slots[r.si] = null; calcAll(); SE.emit('sfx', 'click');
    return refund;
  };
  G.skip = function (target) {      // target = room or floor object with .end
    if (!target.end || target.end <= 0) return '';
    var g = G.gemSkipCost(target.end);
    if (S.gems < g) return 'Not enough gems.';
    S.gems -= g; target.end = 1; calcAll(); tick(0.01); return '';
  };
  G.buyUpgrade = function (id) {
    var u = SE.UPGRADES.filter(function (x) { return x.id === id; })[0];
    var l = S.upg[id] || 0;
    if (l >= u.max) return 'Max level.';
    var c = Math.round(u.cost(l));
    if (S.coins < c) return 'Not enough coins.';
    S.coins -= c; S.upg[id] = l + 1; calcAll(); SE.emit('sfx', 'upgrade');
    return '';
  };
  G.upgCost = function (id) {
    var u = SE.UPGRADES.filter(function (x) { return x.id === id; })[0];
    return Math.round(u.cost(S.upg[id] || 0));
  };
  G.hireManager = function (cat) {
    if (S.mgr[cat]) return '';
    var c = SE.MGR[cat].cost;
    if (S.coins < c) return 'Not enough coins.';
    S.coins -= c; S.mgr[cat] = true; calcAll(); SE.emit('sfx', 'upgrade'); return '';
  };
  G.hireAccountant = function () {
    if (S.acct) return '';
    if (S.gems < 10) return 'Not enough gems (10).';
    S.gems -= 10; S.acct = true; SE.emit('sfx', 'upgrade'); return '';
  };
  G.buyBuilder = function () {
    if (S.builders >= 6) return 'Max builders.';
    var c = G.builderCost();
    if (S.gems < c) return 'Not enough gems (' + c + ').';
    S.gems -= c; S.builders++; SE.emit('sfx', 'upgrade'); return '';
  };
  G.boost = function () {
    if (S.gems < 1) return 'Not enough gems.';
    S.gems -= 1;
    var now = Date.now();
    S.boostEnd = Math.max(S.boostEnd, now) + 5 * 60 * 1000;
    calcAll(); SE.emit('sfx', 'upgrade'); return '';
  };
  G.boostActive = function () { return S.boostEnd > Date.now(); };
  G.giftReady = function () { return S.lastGift !== today(); };
  G.claimGift = function () {
    if (!G.giftReady()) return false;
    S.lastGift = today(); S.gems += 5; S.coins += Math.max(500, C.total * 10); SE.emit('sfx', 'level'); return true;
  };

  // ---------- missions ----------
  var KINDS = ['build', 'upgrade', 'earn', 'floor'];
  G.stageInfo = function () {
    var i = S.stage.i, kind = KINDS[i % 4], goal, text;
    if (kind === 'build') { goal = 2 + i; text = 'Build ' + goal + ' rooms'; }
    else if (kind === 'upgrade') { goal = 3 + i * 2; text = 'Upgrade rooms ' + goal + ' times'; }
    else if (kind === 'earn') { goal = Math.max(2000, Math.round(Math.pow(3.2, i / 2) * 1500)); text = 'Earn ' + SE.fmt(goal) + ' coins'; }
    else { goal = 1 + Math.floor(i / 4); text = 'Build ' + goal + ' new floor' + (goal > 1 ? 's' : ''); }
    var b = S.stage.base, cur;
    if (kind === 'build') cur = S.stats.built - b.built;
    else if (kind === 'upgrade') cur = S.stats.upgrades - b.upgrades;
    else if (kind === 'earn') cur = S.stats.earned - b.earned;
    else cur = S.stats.floorsBuilt - b.floorsBuilt;
    return { i: i, kind: kind, goal: goal, cur: Math.max(0, Math.min(goal, Math.floor(cur))), text: text, gems: 3 + Math.floor(i / 2) };
  };
  function checkStage() {
    var si = G.stageInfo();
    if (si.cur >= si.goal) {
      S.gems += si.gems;
      S.stage.i++;
      S.stage.base = { built: S.stats.built, upgrades: S.stats.upgrades, earned: S.stats.earned, floorsBuilt: S.stats.floorsBuilt };
      SE.emit('toast', { msg: 'Stage complete! +' + si.gems + ' gems', kind: 'good' });
      SE.emit('sfx', 'level');
    }
  }
  G.dailyList = function () {
    var d = S.daily;
    return [
      { text: 'Build 3 rooms', cur: Math.min(3, d.built), goal: 3, gems: 2 },
      { text: 'Upgrade rooms 6 times', cur: Math.min(6, d.upgrades), goal: 6, gems: 2 },
      { text: 'Earn ' + SE.fmt(d.goalEarn) + ' coins', cur: Math.min(d.goalEarn, Math.floor(d.earned)), goal: d.goalEarn, gems: 3 }
    ];
  };
  G.claimDaily = function (i) {
    var l = G.dailyList()[i];
    if (l.cur < l.goal || S.daily.claimed[i]) return false;
    S.daily.claimed[i] = true; S.gems += l.gems; SE.emit('sfx', 'level'); return true;
  };
  G.statVal = function (stat) {
    if (stat === 'floors') return S.floors.length;
    if (stat === 'pop') return C.pop;
    if (stat === 'level') return S.level;
    if (stat === 'lift') { var le = S.elev; return le ? le.cars + le.spd + le.cap : 0; }
    return S.stats[stat] || 0;
  };
  G.achTier = function (a) { return S.ach[a.id] || 0; };
  G.claimAch = function (a) {
    var t = G.achTier(a);
    if (t >= a.goals.length) return false;
    if (G.statVal(a.stat) < a.goals[t]) return false;
    S.ach[a.id] = t + 1; S.gems += a.gems[t]; SE.emit('sfx', 'level'); return true;
  };
  G.claimableCount = function () {
    var n = 0;
    SE.ACHIEVEMENTS.forEach(function (a) { var t = G.achTier(a); if (t < a.goals.length && G.statVal(a.stat) >= a.goals[t]) n++; });
    G.dailyList().forEach(function (l, i) { if (l.cur >= l.goal && !S.daily.claimed[i]) n++; });
    return n;
  };

  // ---------- calculation ----------
  function calcAll() {
    var now = Date.now(), up = S.upg;
    var pm = 1 - 0.06 * (up.grid || 0), wm = 1 - 0.06 * (up.saver || 0);
    var c = {
      list: [], supP: 0, supW: 0, useP: 0, useW: 0, needP: 0, needW: 0,
      pop: 0, jobs: 0, jobsFilled: 0, food: 0, seats: 0, total: 0, bad: 0,
      byCat: { home: 0, office: 0, food: 0, fun: 0 }, foodRatio: 1, sat: 1, mult: 1, notes: []
    };
    S.floors.forEach(function (f, fi) {
      f.slots.forEach(function (r, si) { if (r) { r.fi = fi; r.si = si; c.list.push(r); } });
    });
    c.list.forEach(function (r) {
      if (r.end > 0) return;
      var T = SE.TYPES[r.t];
      if (T.supP) c.supP += SE.lv(T.supP, r.lv, 0.3);
      if (T.supW) c.supW += SE.lv(T.supW, r.lv, 0.3);
    });
    if (SE.ug) SE.ug.supply(c);   // underground utilities add power and water
    c.list.forEach(function (r) {
      var T = SE.TYPES[r.t];
      r.working = false; r.reason = ''; r.inc = 0; r.dp = 0; r.dw = 0;
      if (r.end > 0) { r.status = 'building'; return; }
      if (T.cat === 'supply') { r.working = true; r.status = 'ok'; return; }
      r.dp = Math.ceil(T.pw * (1 + 0.12 * (r.lv - 1)) * pm);
      r.dw = Math.ceil(T.wt * (1 + 0.12 * (r.lv - 1)) * wm);
      c.needP += r.dp; c.needW += r.dw;
      var okP = c.useP + r.dp <= c.supP, okW = c.useW + r.dw <= c.supW;
      if (okP && okW) { c.useP += r.dp; c.useW += r.dw; r.working = true; r.status = 'ok'; }
      else { r.status = 'off'; r.reason = (!okP && !okW) ? 'both' : (!okP ? 'power' : 'water'); c.bad++; }
    });
    c.list.forEach(function (r) {
      if (!r.working) return;
      var T = SE.TYPES[r.t];
      if (T.res) c.pop += SE.lv(T.res, r.lv, 0.25);
      if (T.jobs) c.jobs += SE.lv(T.jobs, r.lv, 0.25);
      if (T.food) c.food += SE.lv(T.food, r.lv, 0.25);
      if (T.seats) c.seats += SE.lv(T.seats, r.lv, 0.25);
    });
    c.foodRatio = c.pop > 0 ? Math.min(1, c.food / c.pop) : 1;
    var jobFill = c.jobs > 0 ? Math.min(1, c.pop / c.jobs) : 1;
    var jf = 0.35 + 0.65 * jobFill;
    c.jobsFilled = Math.round(c.jobs * jf);
    c.sat = c.seats > 0 ? Math.min(1, (c.pop + c.jobsFilled) / c.seats) : 1;
    var boost = S.boostEnd > now ? 2 : 1;
    c.boost = boost;
    c.homeMult = 1; c.cityInc = 0; c.parkUpkeep = 0;
    if (SE.city) SE.city.calc(c, S);   // park: happier customers, more rent from homes
    c.perm = 1 + 0.1 * (up.market || 0);
    c.mult = c.perm * boost;
    c.list.forEach(function (r) {
      if (!r.working) return;
      var T = SE.TYPES[r.t];
      if (!T.income) return;
      var v = SE.incomeAt(T, r.lv) * c.mult * (S.mgr[T.mgr] ? 1.25 : 1);
      if (T.cat === 'home') v *= (0.5 + 0.5 * c.foodRatio) * c.homeMult;
      else if (T.cat === 'office') v *= jf;
      else v *= (0.3 + 0.7 * c.sat);
      r.inc = v; c.total += v; c.byCat[T.mgr] += v;
    });
    if (SE.elev) SE.elev.lobby(c, S);
    if (SE.elev) SE.elev.income(c);      // elevators: bonus on upper floors
    if (SE.city) SE.city.income(c, S);   // shop row income + park upkeep figure
    c.ugInc = {}; c.ugUpkeep = {}; c.ugTotal = 0; c.ugUpkeepTotal = 0;
    if (SE.ug) SE.ug.income(c, S);       // underground levels: parking, storage, mall, metro + upkeep
    // accountant's notes
    if (c.bad > 0) c.notes.push({ bad: true, text: 'Rooms not working: ' + c.bad + ' \u2014 tap the warning signs' });
    if (c.pop > 0 && c.foodRatio < 1) c.notes.push({ text: 'Food for people: ' + Math.floor(c.foodRatio * 100) + '% - build a cafe' });
    if (c.needP > c.supP) c.notes.push({ bad: true, text: 'Power: ' + Math.floor(c.supP / c.needP * 100) + '% - build a Diesel Generator' });
    if (c.needW > c.supW) c.notes.push({ bad: true, text: 'Water: ' + Math.floor(c.supW / c.needW * 100) + '% - build a Water Tank' });
    if (c.seats > 0 && c.sat < 1) c.notes.push({ text: 'Customers: ' + Math.floor(c.sat * 100) + '% - build more homes or offices' });
    C = c;
    if (c.pop > S.stats.peakPop) S.stats.peakPop = c.pop;
  }
  G.calc = calcAll;

  // ---------- main tick ----------
  var accT = 0, stageT = 0;
  function tick(dt) {
    var now = Date.now(), changed = false;
    S.floors.forEach(function (f, fi) {
      if (f.end > 0 && now >= f.end) { f.end = 0; changed = true; SE.emit('done', { fi: fi, floor: true }); }
      f.slots.forEach(function (r, si) {
        if (r && r.end > 0 && now >= r.end) { r.end = 0; changed = true; SE.emit('done', { fi: fi, si: si, t: r.t }); }
      });
    });
    if (S.boostEnd && S.boostEnd <= now && C.boost > 1) changed = true;
    if (SE.city && SE.city.tick(S, C, dt, now)) changed = true;
    if (SE.ug && SE.ug.tick(S, C, dt, now)) changed = true;
    if (SE.elev && SE.elev.tick(S, C, dt)) changed = true;
    if (changed) { calcAll(); SE.emit('sfx', 'done'); }
    var inc = C.total / 60 * dt;
    S.coins += inc; S.stats.earned += inc; S.daily.earned += inc;
    stageT += dt;
    if (stageT > 0.5) { stageT = 0; checkStage(); }
    accT += dt;
    if (accT > 1) { accT = 0; calcAll(); }
  }
  G.tick = tick;

  // ---------- offline ----------
  G.checkAway = function () {
    var now = Date.now(), away = (now - S.lastSave) / 1000;
    if (away < 45) return null;
    var before = S.floors.reduce(function (n, f) { return n + (f.end > 0 && f.end <= now ? 1 : 0) + f.slots.filter(function (r) { return r && r.end > 0 && r.end <= now; }).length; }, 0);
    S.floors.forEach(function (f) {
      if (f.end > 0 && f.end <= now) f.end = 0;
      f.slots.forEach(function (r) { if (r && r.end > 0 && r.end <= now) r.end = 0; });
    });
    if (SE.city) before += SE.city.finishOffline(S, now);
    if (SE.ug) before += SE.ug.finishOffline(S, now);
    calcAll();
    var cap = (3 + (S.acct ? 5 : 0) + (SE.ug ? SE.ug.extraHours() : 0)) * 3600;
    var eff = Math.min(away, cap);
    var rate = 0.10 + 0.05 * (S.upg.offline || 0) + (SE.ug ? SE.ug.offlineBonus() : 0);
    var amount = (C.total / (C.boost || 1)) * (eff / 60) * rate;
    var upkeep = (SE.city ? SE.city.offlineUpkeep(C, eff, rate) : 0) + (SE.ug ? SE.ug.offlineUpkeep(C, eff, rate) : 0) + (SE.elev ? SE.elev.offlineUpkeep(C, eff, rate) : 0);   // park upkeep while away (same % as income)
    amount = Math.max(0, amount - upkeep);
    S.coins += amount; S.stats.earned += amount;
    S.lastSave = now;
    G.save();
    return { away: away, eff: eff, capped: away > cap, amount: amount, rate: rate, finished: before };
  };
  G.addCoins = function (n) { S.coins += n; };
  G.addGems = function (n) { S.gems += n; };
  G.setSound = function (v) { S.sound = v; };
})(window.SE);
