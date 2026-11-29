// =============================================================
// main.js — starts everything up.
// =============================================================
window.NH = window.NH || {};

(() => {
  const start = () => {
    try {
      if (!window.THREE) throw new Error('3D library did not load');
      NH.render.init(document.getElementById('view'));
    } catch (e) {
      document.getElementById('app').innerHTML = `<div id="nogl"><div><h2>New Hack needs 3D graphics</h2><p>Your browser couldn't start WebGL (${e.message}). Try Chrome or Edge with hardware acceleration turned on.</p></div></div>`;
      return;
    }
    NH.ui.init();
    NH.ui.showTitle();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
