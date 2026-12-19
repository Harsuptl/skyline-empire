'use strict';
/* Skyline Empire - boot, main loop, autosave, offline earnings, PWA */
(function (SE) {
  var G = SE.game, V = SE.view, UI = SE.ui;
  G.load();
  V.init(document.getElementById('game'));
  UI.init();
  if (SE.analytics) SE.analytics.init();
  if (G.recovered) setTimeout(function () { UI.toast('Your save was restored from a backup', 'good'); }, 1200);

  var lastT = performance.now(), hudT = 0, saveT = 0;
  function frame(now) {
    var dt = Math.min(0.25, (now - lastT) / 1000); lastT = now;
    G.tick(dt);
    V.render(dt);
    hudT += dt; saveT += dt;
    if (hudT > 0.1) { hudT = 0; UI.hud(); }
    if (saveT > 5) { saveT = 0; G.save(); }
    requestAnimationFrame(frame);
  }

  function handleAway() {
    var a = G.checkAway();
    if (a) { UI.showAway(a); if (a.finished) UI.toast(a.finished + ' building(s) finished while you were away', 'good'); }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) G.save();
    else { lastT = performance.now(); handleAway(); }
  });
  window.addEventListener('pagehide', function () { G.save(); });
  window.addEventListener('beforeunload', function () { G.save(); });

  // first open: handle offline earnings once the splash is gone
  setTimeout(function () {
    document.getElementById('splash').classList.add('gone');
    handleAway();
    var st = G.S();
    if (st.stats.built === 0 && !st.seenIntro) {
      st.seenIntro = true;
      UI.toast('Welcome! Tap BUILD to add rooms. Drag to scroll the tower.', 'good');
    }
  }, 900);
  requestAnimationFrame(frame);

  // PWA: service worker (works on https / localhost)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }
  SE.debug = { G: G, V: V };
})(window.SE);
