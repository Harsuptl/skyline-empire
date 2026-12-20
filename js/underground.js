'use strict';
/* Skyline Empire - underground levels: Parking, Storage, Mall, Utilities, Metro.
   State lives in S.ug.lv[id] = { dug, lv, end, total, closed } (old saves simply have no levels yet).
   Each level: dig it (needs the level above dug), fit it out (takes time), upgrade it up to 5 levels.
   Hooks into game.js: supply() inside calcAll before rooms, income() after the city income, tick(),
   finishOffline(), offlineUpkeep(), extraHours(), offlineBonus(). */
(function (SE) {
  var G = SE.game;
  var ug = SE.ug = {};

  function S() { return G.S(); }
  function box() { var s = S(); if (!s.ug) s.ug = { lv: {} }; if (!s.ug.lv) s.ug.lv = {}; return s.ug.lv; }
  function lvl(id) { return box()[id] || null; }
  ug.get = lvl;
  ug.def = function (id) { return SE.UG[id]; };
  ug.dug = function (id) { var p = lvl(id); return !!(p && p.dug); };
  ug.building = function (id) { var p = lvl(id); return !!(p && p.dug && p.end > 0); };
  ug.built = function (id) { var p = lvl(id); return !!(p && p.dug && p.lv > 0 && !(p.end > 0)); };
  ug.level = function (id) { var p = lvl(id); return ug.built(id) ? p.lv : 0; };
  ug.unlocked = function (id) { return S().level >= SE.UG[id].unlock; };
  ug.prevId = function (id) { var i = SE.UG_ORDER.indexOf(id); return i > 0 ? SE.UG_ORDER[i - 1] : null; };
  ug.prevDug = function (id) { var pv = ug.prevId(id); return !pv || ug.dug(pv); };
  // 'locked' (player level too low) | 'wait' (dig the level above first) | 'dig' | 'dug' (empty chamber) | 'building' | 'built'
  ug.state = function (id) {
    if (ug.dug(id)) { var p = lvl(id); if (p.end > 0) return 'building'; return p.lv > 0 ? 'built' : 'dug'; }
    if (!ug.unlocked(id)) return 'locked';
    if (!ug.prevDug(id)) return 'wait';
    return 'dig';
  };
  ug.digCost = function (id) { return SE.UG[id].dig; };
  ug.buildCost = function (id) { return SE.UG[id].cost; };
  ug.upCost = function (id) { var p = lvl(id), k = SE.UG[id]; return Math.round(k.cost * 0.9 * Math.pow(k.upMul, p.lv - 1)); };
  ug.incomeAt = function (id, lv) { return SE.UG[id].income * Math.pow(1.6, lv - 1); };

  // ---- actions (return '' on success, or a message) ----
  ug.dig = function (id) {
    var k = SE.UG[id]; if (!k) return 'Unknown level.';
    if (ug.dug(id)) return 'Already dug.';
    if (S().level < k.unlock) return 'Unlocks at level ' + k.unlock + '.';
    if (!ug.prevDug(id)) return 'Dig ' + SE.UG[ug.prevId(id)].short + ' first.';
    if (S().coins < k.dig) return 'Not enough coins.';
    S().coins -= k.dig;
    box()[id] = { dug: true, lv: 0, end: 0, total: 0, closed: false };
    G.gainXp(40 + k.n * 10); G.calc(); SE.emit('ug', { id: id, what: 'dig' }); SE.emit('sfx', 'build');
    return '';
  };
  ug.build = function (id) {
    var p = lvl(id), k = SE.UG[id];
    if (!p || !p.dug) return 'Dig this level first.';
    if (p.lv > 0) return 'Already built.';
    if (S().coins < k.cost) return 'Not enough coins.';
    S().coins -= k.cost;
    p.lv = 1; p.total = G.buildMs(k.time); p.end = Date.now() + p.total; p.closed = false;
    G.gainXp(60 + k.n * 10); G.calc(); SE.emit('ug', { id: id, what: 'build' }); SE.emit('sfx', 'build');
    return '';
  };
  ug.upgrade = function (id) {
    var p = lvl(id), k = SE.UG[id];
    if (!p || !(p.lv > 0)) return 'Build it first.';
    if (p.end > 0) return 'Still under construction.';
    if (p.lv >= k.max) return 'Max level.';
    var c = ug.upCost(id);
    if (S().coins < c) return 'Not enough coins.';
    S().coins -= c; p.lv++;
    G.gainXp(20 + p.lv * 4 + k.n * 3); G.calc(); SE.emit('ug', { id: id, what: 'upgrade' }); SE.emit('sfx', 'upgrade');
    return '';
  };
  ug.skip = function (id) { var p = lvl(id); return p ? G.skip(p) : ''; };

  // ---- numbers used by the UI ----
  function open(id) { var p = lvl(id); return !!(p && p.dug && p.lv > 0 && !(p.end > 0) && !p.closed); }
  ug.open = open;
  ug.utilLv = function () { return open('B4') ? lvl('B4').lv : 0; };
  ug.metroLv = function () { return open('B5') ? lvl('B5').lv : 0; };
  ug.upkeepCut = function (id) { return id === 'B4' ? 0 : Math.min(0.6, SE.UG.B4.cut * ug.utilLv()); };
  ug.bays = function (lv) { return 4 + lv * 4; };          // parking spaces
  ug.shopsOpen = function (lv) { return lv >= 3 ? 3 : (lv >= 2 ? 2 : 1); };
  ug.trainCars = function (lv) { return Math.min(5, 1 + lv); };
  ug.passengers = function (lv, inc) { return Math.round((inc || 0) / SE.UG.B5.ticket); };   // tickets sold per minute
  ug.extraHours = function () { var p = lvl('B2'); return open('B2') ? SE.UG.B2.hours * p.lv : 0; };
  ug.offlineBonus = function () { var p = lvl('B2'); return open('B2') ? SE.UG.B2.offBonus * p.lv : 0; };

  function each(fn) {
    var b = box();
    SE.UG_ORDER.forEach(function (id) { var p = b[id]; if (p && p.dug && p.lv > 0 && !(p.end > 0)) fn(id, p, SE.UG[id]); });
  }
  // ---- hooks used by game.js ----
  ug.supply = function (c) {      // Utilities: extra power and water, before rooms use them
    each(function (id, p, k) { if (id === 'B4' && !p.closed) { c.supP += k.supP * p.lv; c.supW += k.supW * p.lv; } });
  };
  ug.income = function (c) {
    c.ugInc = {}; c.ugUpkeep = {}; c.ugTotal = 0;
    var base = c.total / (c.boost || 1);       // upkeep is a share of what the rest of the city earns
    var metro = ug.metroLv();
    each(function (id, p, k) {
      var per = Math.max(k.minUp * p.lv, Math.round(base * k.rate * p.lv));
      per = Math.round(per * (1 - ug.upkeepCut(id)));
      c.ugUpkeep[id] = per;
      if (p.closed) { c.notes.push({ bad: true, text: k.name + ' is closed: you could not pay its upkeep (' + SE.fmt(per) + '/min)' }); return; }
      if (k.income > 0) {
        var v = ug.incomeAt(id, p.lv) * c.mult * (0.3 + 0.7 * c.sat);
        if (id === 'B3' && metro) v *= 1 + SE.UG.B5.link * metro;
        c.ugInc[id] = v; c.ugTotal += v; c.total += v; c.byCat.city = (c.byCat.city || 0) + v; p.inc = v;
      }
    });
    if (metro) {      // the metro brings shoppers to Shop Row
      var sh = SE.PLOT_ORDER.map(function (id) { return SE.city.get(id); }).filter(function (q) { return q && q.own && q.lv > 0 && !(q.end > 0) && q.inc; });
      var extra = 0; sh.forEach(function (q) { extra += q.inc * SE.UG.B5.link * metro; });
      if (extra > 0) { c.ugInc.metroShops = extra; c.ugTotal += extra; c.total += extra; c.byCat.city = (c.byCat.city || 0) + extra; }
    }
    var up = 0; for (var k in c.ugUpkeep) if (!lvl(k).closed) up += c.ugUpkeep[k];
    c.ugUpkeepTotal = up;
  };
  // returns true when something changed and the economy must be recalculated
  ug.tick = function (st, c, dt, now) {
    var changed = false, b = (st.ug && st.ug.lv) || {};
    SE.UG_ORDER.forEach(function (id) {
      var p = b[id]; if (!p || !p.dug) return;
      if (p.end > 0 && now >= p.end) { p.end = 0; changed = true; SE.emit('done', { ug: id }); return; }
      if (!(p.lv > 0) || p.end > 0) return;
      var per = c.ugUpkeep && c.ugUpkeep[id]; if (!per) return;
      if (!p.closed) {
        var need = per / 60 * dt;
        if (st.coins >= need) st.coins -= need;
        else { p.closed = true; changed = true; SE.emit('toast', { msg: SE.UG[id].name + ' closed - cannot pay upkeep!', kind: 'bad' }); }
      } else if (st.coins >= per) { p.closed = false; changed = true; SE.emit('toast', { msg: SE.UG[id].name + ' reopened', kind: 'good' }); }
    });
    return changed;
  };
  ug.finishOffline = function (st, now) {
    var n = 0, b = (st.ug && st.ug.lv) || {};
    SE.UG_ORDER.forEach(function (id) { var p = b[id]; if (p && p.dug && p.end > 0 && p.end <= now) { p.end = 0; n++; } });
    return n;
  };
  ug.offlineUpkeep = function (c, eff, rate) {
    var sum = 0, b = (S().ug && S().ug.lv) || {};
    SE.UG_ORDER.forEach(function (id) { var p = b[id]; if (p && p.dug && p.lv > 0 && !(p.end > 0) && !p.closed) sum += (c.ugUpkeep && c.ugUpkeep[id]) || 0; });
    return sum * (eff / 60) * rate;
  };
})(window.SE);
