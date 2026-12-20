'use strict';
/* Skyline Empire - game data: room types, upgrades, achievements, number formatting */
window.SE = window.SE || {};
(function (SE) {
  SE.W = 180;          // logical tower width in pixels
  SE.RW = 56;          // room width
  SE.RH = 44;          // room / floor height
  SE.TX = 6;           // tower left margin
  SE.SLOTS = 3;        // rooms per floor
  SE.MAXLV = 10;
  SE.MAXFLOORS = 60;
  SE.START_FLOORS = 3;
  SE.SAVE_KEY = 'skylineEmpire.save.v1';

  SE.CATS = [
    { id: 'all', name: 'ALL' }, { id: 'supply', name: 'SUPPLY' }, { id: 'home', name: 'HOME' },
    { id: 'office', name: 'OFFICE' }, { id: 'food', name: 'FOOD' }, { id: 'fun', name: 'FUN' },
    { id: 'city', name: 'CITY' }
  ];

  // manager categories
  SE.MGR = {
    home:   { name: 'Property Manager', cost: 15000,  desc: '+25% apartment & hotel income', label: 'Apartment rent' },
    office: { name: 'Office Manager',   cost: 60000,  desc: '+25% office income',            label: 'Office rent' },
    food:   { name: 'Head Chef',        cost: 40000,  desc: '+25% caf\u00e9 & restaurant income', label: 'Caf\u00e9s & restaurants' },
    fun:    { name: 'Fun Director',     cost: 120000, desc: '+25% gym & arcade income',      label: 'Fitness & fun' }
  };

  function T(id, name, cat, mgr, cost, time, income, unlock, x) {
    SE.TYPES[id] = Object.assign({
      id: id, name: name, cat: cat, mgr: mgr, cost: cost, time: time, income: income, unlock: unlock,
      res: 0, jobs: 0, food: 0, seats: 0, pw: 0, wt: 0, supP: 0, supW: 0
    }, x || {});
  }
  SE.TYPES = {};
  //  id          name                cat       mgr      cost    time income unlock
  T('apartment',  'Apartment',        'home',   'home',  300,    5,   40,    1, { res: 2, pw: 2, wt: 2 });
  T('family',     'Family Apartment', 'home',   'home',  2500,   20,  230,   2, { res: 4, pw: 3, wt: 3 });
  T('hotel',      'Hotel Room',       'home',   'home',  16000,  60,  1300,  6, { res: 3, pw: 4, wt: 5 });
  T('office',     'Office',           'office', 'office', 8000,  40,  650,   4, { jobs: 5, pw: 3, wt: 2 });
  T('cafe',       'Caf\u00e9',        'food',   'food',  1200,   12,  130,   1, { food: 10, seats: 6, pw: 2, wt: 2 });
  T('fastfood',   'Fast Food',        'food',   'food',  5500,   30,  420,   3, { food: 18, seats: 8, pw: 3, wt: 3 });
  T('restaurant', 'Restaurant',       'food',   'food',  14000,  50,  1000,  5, { food: 30, seats: 12, pw: 4, wt: 4 });
  T('gym',        'Gym',              'fun',    'fun',   22000,  80,  1800,  7, { seats: 10, pw: 5, wt: 3 });
  T('arcade',     'Game Arena',       'fun',    'fun',   50000,  120, 4000,  9, { seats: 12, pw: 6, wt: 2 });
  T('generator',  'Diesel Generator', 'supply', '',      500,    8,   0,     1, { supP: 12 });
  T('solar',      'Solar Plant',      'supply', '',      9000,   45,  0,     5, { supP: 55 });
  T('watertank',  'Water Tank',       'supply', '',      500,    8,   0,     1, { supW: 12 });
  T('waterplant', 'Water Plant',      'supply', '',      9000,   45,  0,     5, { supW: 55 });

  SE.TYPE_ORDER = ['generator', 'watertank', 'solar', 'waterplant', 'apartment', 'family', 'hotel',
    'office', 'cafe', 'fastfood', 'restaurant', 'gym', 'arcade'];

  // leveled values
  // ---- city expansion (land plots beside the tower) ----
  // world x: the tower occupies 0..180. Plots sit left and right of it.
  SE.PLOTS = {
    R1: { id: 'R1', name: 'East Lot',  x: 186,  w: 176, kind: 'park',  unlock: 3, land: 8000 },
    L1: { id: 'L1', name: 'West Lot',  x: -182, w: 176, kind: 'shops', unlock: 5, land: 15000 }
  };
  SE.PLOT_ORDER = ['R1', 'L1'];
  SE.CITY = {
    park:  { name: 'City Park', cost: 12000, time: 120, max: 5, upMul: 2.2,
             home: 0.05, sat: 0.04, upkeep: 0.005, minUpkeep: 8,
             desc: 'Residents love living next to a park: more rent from homes and happier customers. Costs upkeep every minute.' },
    shops: { name: 'Shop Row', cost: 30000, time: 180, max: 5, upMul: 1.9, income: 2400,
             desc: 'A street of small shops. Earns coins from your residents and workers.' }
  };
  SE.lv = function (base, lv, k) { return Math.round(base * (1 + k * (lv - 1))); };
  SE.incomeAt = function (t, lv) { return t.income * Math.pow(1.6, lv - 1); };

  SE.UPGRADES = [
    { id: 'market',  name: 'City Marketing', icon: 'chart', max: 20, cost: function (l) { return 3000 * Math.pow(2.4, l); },
      desc: function (l) { return '+10% all income per level (now +' + (l * 10) + '%)'; } },
    { id: 'fast',    name: 'Fast Builders',  icon: 'hammer', max: 8, cost: function (l) { return 2000 * Math.pow(2.2, l); },
      desc: function (l) { return '-8% build time per level (now -' + (l * 8) + '%)'; } },
    { id: 'grid',    name: 'Smart Grid',     icon: 'bolt', max: 8, cost: function (l) { return 2500 * Math.pow(2.2, l); },
      desc: function (l) { return '-6% power use per level (now -' + (l * 6) + '%)'; } },
    { id: 'saver',   name: 'Water Saver',    icon: 'drop', max: 8, cost: function (l) { return 2500 * Math.pow(2.2, l); },
      desc: function (l) { return '-6% water use per level (now -' + (l * 6) + '%)'; } },
    { id: 'offline', name: 'Night Watch',    icon: 'moon', max: 10, cost: function (l) { return 5000 * Math.pow(2.5, l); },
      desc: function (l) { return 'Offline earnings ' + (10 + l * 5) + '% (base 10%)'; } }
  ];

  SE.ACHIEVEMENTS = [
    { id: 'floors', name: 'Sky High',      stat: 'floors',  unit: 'floors',   goals: [5, 10, 20, 40],           gems: [3, 5, 10, 20] },
    { id: 'rooms',  name: 'Master Builder', stat: 'built',  unit: 'rooms built', goals: [10, 30, 60, 120],      gems: [3, 5, 10, 20] },
    { id: 'pop',    name: 'Busy Tower',    stat: 'pop',     unit: 'residents', goals: [20, 100, 400, 1500],      gems: [3, 5, 10, 20] },
    { id: 'earn',   name: 'Money Maker',   stat: 'earned',  unit: 'coins earned', goals: [1e4, 1e6, 1e9, 1e12],  gems: [3, 5, 10, 20] },
    { id: 'level',  name: 'Rising Star',   stat: 'level',   unit: 'player level', goals: [5, 10, 20, 35],        gems: [3, 5, 10, 20] },
    { id: 'upg',    name: 'Tinkerer',      stat: 'upgrades', unit: 'room upgrades', goals: [10, 50, 150, 400],   gems: [3, 5, 10, 20] }
  ];

  var UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  SE.fmt = function (n) {
    if (!isFinite(n)) return '\u221e';
    n = Math.floor(n);
    if (n < 1000) return String(Math.max(0, n));
    var i = 0, v = n;
    while (v >= 1000 && i < UNITS.length - 1) { v /= 1000; i++; }
    var d = v < 10 ? 2 : v < 100 ? 1 : 0, s = v.toFixed(d);
    if (parseFloat(s) >= 1000 && i < UNITS.length - 1) { v /= 1000; i++; s = v.toFixed(2); }   // 999.99M -> 1.00B, never "1000M"
    return s + UNITS[i];
  };
  SE.fmtTime = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    if (sec < 60) return sec + 's';
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m < 60) return m + 'm ' + (s < 10 ? '0' : '') + s + 's';
    var h = Math.floor(m / 60);
    return h + 'h ' + (m % 60) + 'm';
  };
})(window.SE);
