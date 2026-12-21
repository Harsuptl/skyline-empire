'use strict';
/* Skyline Empire - optional Google Analytics 4 (anonymous gameplay stats).
   - Does nothing unless SE.GA_MEASUREMENT_ID is set in js/config.js.
   - Players can switch it off in Settings (stored locally).
   - Observes the game from outside: it wraps a few game functions to report events and never changes their results. */
(function (SE) {
  var G = SE.game;
  var OPT_KEY = 'skylineEmpire.analytics';   // 'off' when the player opted out
  var FIRST_KEY = 'skylineEmpire.firstSeen'; // first time this browser opened the game
  var COUNT_KEY = 'skylineEmpire.sessions';  // how many times the game was opened
  var A = SE.analytics = { log: [], active: false };

  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { }
    return null;
  }
  function idOk() { return /^G-[A-Z0-9]{4,}$/.test(SE.GA_MEASUREMENT_ID || ''); }
  function dnt() { return navigator.doNotTrack === '1' || window.doNotTrack === '1'; }
  A.configured = function () { return idOk(); };
  A.enabled = function () { return idOk() && ls(OPT_KEY) !== 'off' && !dnt(); };

  function loadGA() {
    if (A.active || !A.enabled()) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', SE.GA_MEASUREMENT_ID, {
      allow_google_signals: false, allow_ad_personalization_signals: false,
      send_page_view: true
    });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(SE.GA_MEASUREMENT_ID);
    document.head.appendChild(s);
    A.active = true;
  }

  A.setEnabled = function (on) {
    ls(OPT_KEY, on ? 'on' : 'off');
    if (!on) {
      if (idOk()) window['ga-disable-' + SE.GA_MEASUREMENT_ID] = true;
      A.active = false;
    } else {
      if (idOk()) window['ga-disable-' + SE.GA_MEASUREMENT_ID] = false;
      loadGA();
    }
  };

  // track(): sends to GA4 only when enabled; always keeps a small local log (used by tests)
  A.track = function (name, params) {
    params = params || {};
    A.log.push({ name: name, params: params });
    if (A.log.length > 100) A.log.shift();
    if (A.active && A.enabled() && window.gtag) {
      try { window.gtag('event', name, params); } catch (e) { }
    }
  };

  function wrap(name, fn, obj) {
    obj = obj || G;
    var orig = obj[name];
    if (typeof orig !== 'function') return;
    obj[name] = function () {
      var res = orig.apply(this, arguments);
      try { fn(res, arguments); } catch (e) { }
      return res;
    };
  }

  A.init = function () {
    var S = G.S();
    if (idOk() && ls(OPT_KEY) === 'off') window['ga-disable-' + SE.GA_MEASUREMENT_ID] = true;
    loadGA();

    // first open vs returning player (kept in its own key; unaffected by game resets)
    var first = parseInt(ls(FIRST_KEY), 10);
    var hadProgress = S.stats.built > 0 || S.floors.length > SE.START_FLOORS;
    var isNew = !first && !hadProgress;
    if (!first) { first = (hadProgress && S.startedAt) || Date.now(); ls(FIRST_KEY, String(first)); }
    var n = (parseInt(ls(COUNT_KEY), 10) || 0) + 1; ls(COUNT_KEY, String(n));
    var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    var base = { display_mode: standalone ? 'standalone' : 'browser', session_number: n, player_level: S.level, floors: S.floors.length };
    A.track('game_start', base);
    if (isNew) A.track('first_open', {});
    else A.track('returning_player', {
      days_since_first: Math.floor((Date.now() - first) / 86400000), session_number: n, player_level: S.level
    });

    // gameplay events (wrappers report only successful actions)
    wrap('placeRoom', function (r, a) { if (r === '') A.track('room_built', { room_type: a[2], player_level: G.S().level }); });
    wrap('buildFloor', function (r) { if (r === '') A.track('floor_built', { floor_count: G.S().floors.length }); });
    wrap('upgradeRoom', function (r, a) { if (r === '' && a[0]) A.track('room_upgraded', { room_type: a[0].t, room_level: a[0].lv }); });
    wrap('boost', function (r) { if (r === '') A.track('boost_used', {}); });
    wrap('claimGift', function (r) { if (r === true) A.track('daily_gift_claimed', {}); });
    wrap('claimDaily', function (r) { if (r === true) A.track('daily_mission_claimed', {}); });
    wrap('claimAch', function (r, a) { if (r === true) A.track('achievement_claimed', { achievement_id: String(a[0] && a[0].id) }); });
    wrap('buyBuilder', function (r) { if (r === '') A.track('gem_purchase', { item: 'builder' }); });
    wrap('hireAccountant', function (r) { if (r === '' && G.S().acct) A.track('gem_purchase', { item: 'accountant' }); });
    wrap('checkAway', function (r) {
      if (r) A.track('offline_earnings_shown', { minutes_away: Math.round(r.away / 60), capped: !!r.capped });
    });
    if (SE.city) {
      wrap('buy', function (r, a) { if (r === '') A.track('city_land_bought', { plot: String(a[0]) }); }, SE.city);
      wrap('build', function (r, a) { if (r === '') A.track('city_built', { plot: String(a[0]), kind: SE.PLOTS[a[0]].kind }); }, SE.city);
      wrap('upgrade', function (r, a) { if (r === '') A.track('city_upgraded', { plot: String(a[0]), level: SE.city.get(a[0]).lv }); }, SE.city);
      if (SE.ug) {
        wrap('dig', function (r, a) { if (r === '') A.track('underground_dug', { level_id: String(a[0]) }); }, SE.ug);
        wrap('build', function (r, a) { if (r === '') A.track('underground_built', { level_id: String(a[0]) }); }, SE.ug);
        wrap('upgrade', function (r, a) { if (r === '') A.track('underground_upgraded', { level_id: String(a[0]), level: SE.ug.get(a[0]).lv }); }, SE.ug);
      }
    }
    if (SE.elev) {
      wrap('buyCar', function (r) { if (r === '') A.track('elevator_installed', { cars: SE.elev.cars() }); }, SE.elev);
      wrap('upgrade', function (r, a) { if (r === '') A.track('elevator_upgraded', { kind: String(a[0]) }); }, SE.elev);
    }
    SE.on('reset', function () { A.track('game_reset', {}); lastLevel = 1; lastStage = 0; });

    // level and stage changes happen inside game logic, so watch for them
    var lastLevel = S.level, lastStage = S.stage.i;
    setInterval(function () {
      var s = G.S(); if (!s) return;
      if (s.level > lastLevel) A.track('level_up', { level: s.level });
      if (s.stage.i > lastStage) A.track('stage_complete', { stage: s.stage.i });
      lastLevel = s.level; lastStage = s.stage.i;
    }, 2000);

    window.addEventListener('appinstalled', function () { A.track('pwa_installed', {}); });
  };
})(window.SE);
