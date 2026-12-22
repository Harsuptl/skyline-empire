'use strict';
/* Skyline Empire - Phase 3 elevators.
   State: S.elev = { cars, spd, cap, closed }  (old saves have none: no elevator, nothing changes for them).
   One glass shaft on the left of the tower. Up to 3 cars; each car serves its own zone of floors
   (1 car = whole tower, 2 = lower/upper half, 3 = thirds) so cars never collide in the shaft.
   Efficiency e = min(1, capacity / demand). Rooms on floor 4 and above earn up to +12% x e.
   Each car costs upkeep per minute; if coins run out the elevators stop until they can be paid again.
   Hooks in game.js: income() after the room loop, tick(), offlineUpkeep(). */
(function (SE) {
  var G = SE.game;
  var E = SE.elev = {};

  SE.ELEV = {
    maxCars: 3, maxUp: 8, boost: 0.12, firstFloor: 3,          // bonus applies on floors index >= 3 (floor 4+)
    cars: [{ unlock: 3, cost: 8000 }, { unlock: 8, cost: 60000 }, { unlock: 14, cost: 400000 }],
    upCost: function (l) { return Math.round(4000 * Math.pow(2.2, l)); },
    perRoom: 5,                                                // riders per minute each upper room generates
    upkeepMin: 30, upkeepRate: 0.003
  };

  function S() { return G.S(); }
  function st() { var s = S(); if (!s.elev) s.elev = { cars: 0, spd: 0, cap: 0, closed: false }; return s.elev; }
  E.get = st;
  E.cars = function () { return st().cars | 0; };
  E.active = function () { return E.cars() > 0 && !st().closed; };
  E.tripSec = function (spd) { return Math.max(4, 12 - 1.0 * (spd == null ? st().spd : spd)); };
  E.capacity = function (cap) { return 6 + 2 * (cap == null ? st().cap : cap); };           // riders per trip
  E.throughput = function () { var e = st(); return e.cars * E.capacity() * 60 / E.tripSec(); };   // riders / minute
  E.nextCar = function () { var n = E.cars(); return n < SE.ELEV.maxCars ? SE.ELEV.cars[n] : null; };
  E.zone = function (k, nFloors, cars) {                                                    // floors [lo,hi] served by car k
    cars = cars || E.cars(); var z = Math.ceil(nFloors / cars);
    return { lo: Math.min(nFloors - 1, k * z), hi: Math.min(nFloors - 1, (k + 1) * z - 1) };
  };
  E.buyCar = function () {
    var s = S(), e = st(), nx = E.nextCar();
    if (!nx) return 'All elevators installed.';
    if (s.level < nx.unlock) return 'Unlocks at level ' + nx.unlock + '.';
    if (s.coins < nx.cost) return 'Not enough coins.';
    s.coins -= nx.cost; e.cars++; e.closed = false; G.calc(); SE.emit('sfx', 'upgrade'); SE.emit('elev'); return '';
  };
  E.upCostOf = function (k) { return SE.ELEV.upCost(st()[k] || 0); };
  E.upgrade = function (k) {
    var s = S(), e = st();
    if (k !== 'spd' && k !== 'cap') return 'Unknown upgrade.';
    if (e.cars < 1) return 'Install an elevator first.';
    if (e[k] >= SE.ELEV.maxUp) return 'Max level.';
    var c = E.upCostOf(k);
    if (s.coins < c) return 'Not enough coins.';
    s.coins -= c; e[k]++; G.calc(); SE.emit('sfx', 'upgrade'); SE.emit('elev'); return '';
  };

  // ---- hooks used by game.js ----
  // Grand Lobby city upgrade: +4% per level on rooms of floors 1-3 (new upgrade, level 0 = no effect)
  E.lobby = function (c, s) {
    var l = (s.upg && s.upg.lobby) || 0; if (!l) return;
    c.list.forEach(function (r) { if (r.working && r.fi < 3 && r.inc) { var d = r.inc * 0.04 * l; r.inc += d; c.total += d; var T = SE.TYPES[r.t]; if (c.byCat[T.mgr] != null) c.byCat[T.mgr] += d; } });
  };
  E.income = function (c) {
    var e = st(), X = SE.ELEV;
    c.elev = { cars: e.cars, demand: 0, capacity: 0, eff: 0, bonus: 0, upkeep: 0, closed: !!e.closed, happy: 0 };
    if (e.cars < 1) return;
    var base = 0, demand = 0;
    c.list.forEach(function (r) { if (r.working && r.fi >= X.firstFloor) { demand += X.perRoom; base += r.inc; } });
    var cap = E.throughput(), eff = e.closed ? 0 : (demand > 0 ? Math.min(1, cap / demand) : 1);
    var bonus = base * X.boost * eff;
    c.elev.demand = demand; c.elev.capacity = cap; c.elev.eff = eff;
    var ref = c.total / (c.boost || 1);
    c.elev.upkeep = Math.max(X.upkeepMin * e.cars, Math.round((ref + (bonus / (c.boost || 1))) * X.upkeepRate * e.cars));
    if (bonus > 0 && eff > 0) {
      c.list.forEach(function (r) { if (r.working && r.fi >= X.firstFloor && r.inc) { var d = r.inc * X.boost * eff; r.inc += d; var T = SE.TYPES[r.t]; if (c.byCat[T.mgr] != null) c.byCat[T.mgr] += d; } });
      c.total += bonus; c.elev.bonus = bonus;
    }
  };
  E.tick = function (s, c, dt) {
    var e = s.elev; if (!e || e.cars < 1 || !c.elev) return false;
    var per = c.elev.upkeep; if (!per) return false;
    if (!e.closed) {
      var need = per / 60 * dt;
      if (s.coins >= need) { s.coins -= need; return false; }
      e.closed = true; SE.emit('toast', { msg: 'Elevators stopped - cannot pay upkeep!', kind: 'bad' }); return true;
    }
    if (s.coins >= per) { e.closed = false; SE.emit('toast', { msg: 'Elevators running again', kind: 'good' }); return true; }
    return false;
  };
  E.offlineUpkeep = function (c, eff, rate) {
    var e = S().elev; if (!e || e.cars < 1 || e.closed || !c.elev) return 0;
    return c.elev.upkeep * (eff / 60) * rate;
  };
})(window.SE);
