'use strict';
/* Skyline Empire - city expansion: land plots, City Park, Shop Row.
   State lives in S.city.plots[id] = { own, lv, end, total, closed }  (old saves simply have no plots yet).
   Hooks into game.js: calc() before room income, income() after, tick(), finishOffline(), offlineUpkeep(). */
(function (SE) {
  var G = SE.game;
  var city = SE.city = {};

  function S() { return G.S(); }
  function plot(id) { var c = S().city; if (!c) c = S().city = { plots: {} }; if (!c.plots) c.plots = {}; return c.plots[id] || null; }
  city.get = plot;
  city.def = function (id) { return SE.PLOTS[id]; };
  city.kind = function (id) { return SE.CITY[SE.PLOTS[id].kind]; };
  city.owned = function (id) { var p = plot(id); return !!(p && p.own); };
  city.unlocked = function (id) { return S().level >= SE.PLOTS[id].unlock; };
  city.built = function (id) { var p = plot(id); return !!(p && p.own && p.lv > 0 && !(p.end > 0)); };
  city.building = function (id) { var p = plot(id); return !!(p && p.own && p.end > 0); };
  city.level = function (id) { var p = plot(id); return p && p.own && !(p.end > 0) ? p.lv : 0; };

  city.landCost = function (id) { return SE.PLOTS[id].land; };
  city.buildCost = function (id) { return city.kind(id).cost; };
  city.upCost = function (id) { var p = plot(id), k = city.kind(id); return Math.round(k.cost * 0.9 * Math.pow(k.upMul, p.lv - 1)); };

  // ---- actions (return '' on success, or a message) ----
  city.buy = function (id) {
    var d = SE.PLOTS[id]; if (!d) return 'Unknown plot.';
    if (city.owned(id)) return 'You already own this land.';
    if (S().level < d.unlock) return 'Unlocks at level ' + d.unlock + '.';
    if (S().coins < d.land) return 'Not enough coins.';
    S().coins -= d.land;
    S().city.plots[id] = { own: true, lv: 0, end: 0, total: 0, closed: false };
    G.gainXp(30); G.calc(); SE.emit('city', { id: id, what: 'land' }); SE.emit('sfx', 'build');
    return '';
  };
  city.build = function (id) {
    var p = plot(id), k = city.kind(id);
    if (!p || !p.own) return 'Buy the land first.';
    if (p.lv > 0) return 'Already built.';
    if (S().coins < k.cost) return 'Not enough coins.';
    S().coins -= k.cost;
    p.lv = 1; p.total = G.buildMs(k.time); p.end = Date.now() + p.total; p.closed = false;
    G.gainXp(40); G.calc(); SE.emit('city', { id: id, what: 'build' }); SE.emit('sfx', 'build');
    return '';
  };
  city.upgrade = function (id) {
    var p = plot(id), k = city.kind(id);
    if (!p || !(p.lv > 0)) return 'Build it first.';
    if (p.end > 0) return 'Still under construction.';
    if (p.lv >= k.max) return 'Max level.';
    var c = city.upCost(id);
    if (S().coins < c) return 'Not enough coins.';
    S().coins -= c; p.lv++;
    G.gainXp(15 + p.lv * 3); G.calc(); SE.emit('city', { id: id, what: 'upgrade' }); SE.emit('sfx', 'upgrade');
    return '';
  };
  city.skip = function (id) { var p = plot(id); return p ? G.skip(p) : ''; };

  // ---- numbers used by the UI ----
  city.parkOpen = function () { var p = plot('R1'); return !!(p && p.own && p.lv > 0 && !(p.end > 0) && !p.closed); };
  city.parkBonus = function (lv) { var k = SE.CITY.park; return { home: k.home * lv, sat: k.sat * lv }; };
  city.shopIncome = function (lv) { return SE.CITY.shops.income * Math.pow(1.6, lv - 1); };
  city.visitors = function (lv) { return 3 + lv * 2; };

  // ---- hooks used by game.js ----
  function eachBuilt(fn) {
    var pl = (S().city && S().city.plots) || {};
    SE.PLOT_ORDER.forEach(function (id) { var p = pl[id]; if (p && p.own && p.lv > 0 && !(p.end > 0)) fn(id, p, SE.CITY[SE.PLOTS[id].kind]); });
  }
  city.calc = function (c, st) {
    eachBuilt(function (id, p, k) {
      if (k === SE.CITY.park && !p.closed) {
        c.homeMult += k.home * p.lv;
        c.sat = Math.min(1, c.sat + k.sat * p.lv);
      }
    });
  };
  city.income = function (c, st) {
    var base = 0;
    eachBuilt(function (id, p, k) {
      if (k === SE.CITY.shops) {
        var v = city.shopIncome(p.lv) * c.mult * (0.3 + 0.7 * c.sat);
        c.cityInc += v; c.total += v; c.byCat.city = (c.byCat.city || 0) + v; p.inc = v;
      }
    });
    var plk = st.city.plots.R1;
    if (plk && plk.own && plk.lv > 0 && !(plk.end > 0)) {
      var k = SE.CITY.park, per = Math.max(k.minUpkeep * plk.lv, Math.round(c.total / (c.boost || 1) * k.upkeep * plk.lv));
      c.parkUpkeep = per;
      if (plk.closed) c.notes.push({ bad: true, text: 'City Park is closed: you could not pay its upkeep (' + SE.fmt(per) + '/min)' });
    }
  };
  // returns true when something changed and the economy must be recalculated
  city.tick = function (st, c, dt, now) {
    var changed = false, pl = (st.city && st.city.plots) || {};
    SE.PLOT_ORDER.forEach(function (id) {
      var p = pl[id]; if (!p || !p.own) return;
      if (p.end > 0 && now >= p.end) { p.end = 0; changed = true; SE.emit('done', { city: id }); }
    });
    var pk = pl.R1;
    if (pk && pk.own && pk.lv > 0 && !(pk.end > 0) && c.parkUpkeep > 0) {
      var need = c.parkUpkeep / 60 * dt;
      if (!pk.closed) {
        if (st.coins >= need) st.coins -= need;
        else { pk.closed = true; changed = true; SE.emit('toast', { msg: 'City Park closed - cannot pay upkeep!', kind: 'bad' }); }
      } else if (st.coins >= c.parkUpkeep) { pk.closed = false; changed = true; SE.emit('toast', { msg: 'City Park reopened', kind: 'good' }); }
    }
    return changed;
  };
  city.finishOffline = function (st, now) {
    var n = 0, pl = (st.city && st.city.plots) || {};
    SE.PLOT_ORDER.forEach(function (id) { var p = pl[id]; if (p && p.own && p.end > 0 && p.end <= now) { p.end = 0; n++; } });
    return n;
  };
  city.offlineUpkeep = function (c, eff, rate) {
    var pk = S().city && S().city.plots && S().city.plots.R1;
    if (!pk || !pk.own || !(pk.lv > 0) || pk.end > 0 || pk.closed) return 0;
    return (c.parkUpkeep || 0) * (eff / 60) * rate;
  };
})(window.SE);
