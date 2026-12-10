/* ============================================================
   主题：全站唯一实现
   - 读同一个 localStorage 键（yyc-theme）
   - 没有保存过时跟随系统
   - 有 #themeToggle 按钮时，接管点击（含旋转动效）
   - 跨标签页用 storage 事件同步；bfcache 返回时补同步
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'yyc-theme';
  var root = document.documentElement;
  var btn = null;
  var turning = false;

  function systemPref() {
    return (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function read() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function write(mode) {
    try { localStorage.setItem(KEY, mode); } catch (e) {}
  }
  function norm(v) {
    return (v === 'dark' || v === 'light') ? v : systemPref();
  }

  function apply(mode) {
    root.setAttribute('data-yyc-theme', mode);

    /* 图标：月亮 / 太阳 */
    var moon = document.getElementById('iconMoon');
    var sun = document.getElementById('iconSun');
    if (moon && sun) {
      moon.classList.toggle('u-hidden', mode === 'dark');
      sun.classList.toggle('u-hidden', mode !== 'dark');
    }

    if (btn) btn.setAttribute('aria-label', mode === 'dark' ? '切换到白昼模式' : '切换到黑夜模式');

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#0f1318' : '#f7f4ee');
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) cs.setAttribute('content', mode === 'dark' ? 'dark' : 'light');
  }

  /* ---- 首屏立即应用，避免闪一下 ---- */
  apply(norm(read()));

  /* ---- 按钮 ---- */
  function bind() {
    btn = document.getElementById('themeToggle');
    if (!btn || btn.__yycBound) return;
    btn.__yycBound = true;

    btn.addEventListener('click', function () {
      if (turning) return;
      turning = true;

      var next = root.getAttribute('data-yyc-theme') === 'dark' ? 'light' : 'dark';

      btn.classList.remove('is-turning');
      void btn.offsetWidth;              /* 强制回流，动画可重放 */
      btn.classList.add('is-turning');

      setTimeout(function () {           /* 转到一半换图标 */
        apply(next);
        write(next);
      }, 210);

      setTimeout(function () {           /* 转完复位 */
        btn.style.transition = 'none';
        btn.classList.remove('is-turning');
        void btn.offsetWidth;
        btn.style.transition = '';
        turning = false;
      }, 620);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }

  /* ---- 跨标签页同步 ---- */
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    if (e.newValue === 'dark' || e.newValue === 'light') apply(e.newValue);
  });

  /* ---- 从 bfcache 返回时补一次 ---- */
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) apply(norm(read()));
  });
})();
