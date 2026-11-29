/* 背景音乐：默认不自动播放（浏览器会拦），点按钮才响；记住开关。 */
(function () {
  'use strict';
  var src = 'assets/audio/meditation-impromptu-02.m4a';
  try {
    console.log('%c BGM ', 'background:#22d3ee;color:#04121a;font-weight:800;padding:2px 6px;border-radius:3px;',
      '"Meditation Impromptu 02" — Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 — http://creativecommons.org/licenses/by/4.0/\n可商用，保留署名即可。');
  } catch (e) {}
  var KEY = 'yyc-bgm';
  var audio = new Audio(src);
  audio.loop = true;
  audio.volume = 0.28;
  audio.preload = 'none';

  function attach(btn) {
    if (!btn) return;
    var on = false;
    function paint() {
      btn.textContent = on ? '♪' : '♪̸';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.title = on ? '关闭音乐' : '播放音乐';
      btn.classList.toggle('is-on', on);
    }
    paint();
    btn.addEventListener('click', function () {
      if (on) { audio.pause(); on = false; try { localStorage.setItem(KEY, '0'); } catch (e) {} }
      else {
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
        on = true;
        try { localStorage.setItem(KEY, '1'); } catch (e) {}
      }
      paint();
    });
  }

  /* 版权说明：点 © 弹出，点空白或再点一次收起 */
  function attachInfo(btn) {
    if (!btn) return;
    var panel = document.createElement('div');
    panel.className = 'bgm-panel';
    panel.setAttribute('role', 'note');
    panel.innerHTML = '<strong>BGM · Meditation Impromptu 02</strong>' +
      '<span>Kevin MacLeod · incompetech.com</span>' +
      '<span class="bgm-panel__note">Creative Commons BY 4.0，可商用，保留署名即可。</span>';
    document.body.appendChild(panel);

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      panel.classList.toggle('is-open');
    });
    document.addEventListener('click', function (e) {
      if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('is-open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') panel.classList.remove('is-open');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    attach(document.getElementById('bgmBtn'));
    attachInfo(document.getElementById('bgmInfo'));
  });
})();
