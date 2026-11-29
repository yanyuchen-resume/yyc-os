/* 黑夜模式：跟随系统 / 手动切换，存 localStorage */
(function () {
  'use strict';
  var KEY = 'yyc-theme';
  var root = document.documentElement;
  var btn, icon;

  function apply(mode) {
    root.setAttribute('data-yyc-theme', mode);
    var moon = document.getElementById('iconMoon');
    var sun = document.getElementById('iconSun');
    if (moon && sun) {
      moon.classList.toggle('u-hidden', mode === 'dark');
      sun.classList.toggle('u-hidden', mode !== 'dark');
    }
    if (btn) btn.setAttribute('aria-label', mode === 'dark' ? '切换到白昼模式' : '切换到黑夜模式');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#0a0c10' : '#ffffff');
  }

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var prefersDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  apply(saved || (prefersDark ? 'dark' : 'light'));

  document.addEventListener('DOMContentLoaded', function () {
    btn = document.getElementById('themeToggle');
    icon = document.getElementById('themeIcon');
    if (!btn) return;
    var m0 = document.getElementById('iconMoon'), s0 = document.getElementById('iconSun');
    if (m0 && s0 && root.getAttribute('data-yyc-theme') === 'dark') {
      m0.classList.add('u-hidden');
      s0.classList.remove('u-hidden');
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-yyc-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });
})();
